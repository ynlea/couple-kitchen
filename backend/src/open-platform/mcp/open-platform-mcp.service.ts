import { Injectable } from '@nestjs/common'
import { resolveAppVersionInfo } from '../../health/app-version'
import { OpenPlatformKeyService } from '../open-platform-key.service'
import { AuthenticatedOpenClient } from '../types/authenticated-open-client'
import {
  DEFAULT_MCP_PROTOCOL_VERSION,
  JSON_RPC_ERROR_CODE,
  JSON_RPC_VERSION,
  JsonRpcId,
  JsonRpcResponse,
  McpHttpHandlingResult,
  McpProtocolVersion,
  McpRpcError,
  SUPPORTED_MCP_PROTOCOL_VERSIONS,
} from './mcp.types'
import { OpenPlatformMcpToolsService } from './open-platform-mcp-tools.service'

const SERVER_INSTRUCTIONS = [
  '本服务为「情侣厨房」家庭开放平台 MCP 服务端，所有工具均自动限定在当前 API Key 所属家庭范围内。',
  '1. 查询或修改菜谱前，先用 list_dishes 获取 dishId；更新菜谱前先调用 get_dish_recipe 读取最新 version，并在 upsert_dish_recipe 中传入 expectedVersion 以通过乐观锁保护。',
  '2. 向买菜清单导入食材前，建议先调用 preview_shopping_list_import 预览去重后的候选项（调料与可选料默认不勾选），确认后再调用 import_shopping_list_items。',
  '3. 需要上传菜品图片或菜谱步骤图片时，先调用 upload_image（支持公开图片链接代拉转存或 Base64 上传）或通过 POST /api/v1/open/agent/uploads/image 直传获取 objectKey，再传入 create_dish / update_dish 的 imageObjectKeys 或 upsert_dish_recipe 步骤的 imageObjectKey。',
  '4. 菜品分类、菜品、菜谱与买菜清单均支持完整增删改查；删除分类/菜品默认归档（可恢复），传 permanent=true 可彻底删除无历史订单引用的空分类或菜品；当前版本仍不开放下单及修改订单状态。',
].join('\n')

@Injectable()
export class OpenPlatformMcpService {
  constructor(
    private readonly openPlatformKeyService: OpenPlatformKeyService,
    private readonly mcpToolsService: OpenPlatformMcpToolsService,
  ) {}

  async handleHttpPayload(
    client: AuthenticatedOpenClient,
    rawBody: unknown,
    headerProtocolVersion?: string,
  ): Promise<McpHttpHandlingResult> {
    let negotiatedVersion = this.negotiateProtocolVersion(headerProtocolVersion)

    if (Array.isArray(rawBody)) {
      if (rawBody.length === 0) {
        return {
          statusCode: 400,
          protocolVersion: negotiatedVersion,
          body: this.errorResponse(
            null,
            JSON_RPC_ERROR_CODE.INVALID_REQUEST,
            'Empty JSON-RPC batch is not allowed.',
          ),
        }
      }

      const responses: JsonRpcResponse[] = []
      for (const item of rawBody) {
        const handled = await this.handleSingleMessage(
          client,
          item,
          negotiatedVersion,
        )
        negotiatedVersion = handled.protocolVersion
        if (handled.response) {
          responses.push(handled.response)
        }
      }

      if (responses.length === 0) {
        return {
          statusCode: 202,
          protocolVersion: negotiatedVersion,
        }
      }

      return {
        statusCode: 200,
        protocolVersion: negotiatedVersion,
        body: responses,
      }
    }

    if (!this.isPlainObject(rawBody)) {
      return {
        statusCode: 400,
        protocolVersion: negotiatedVersion,
        body: this.errorResponse(
          null,
          JSON_RPC_ERROR_CODE.INVALID_REQUEST,
          'Request body must be a JSON-RPC 2.0 object or non-empty batch array.',
        ),
      }
    }

    const handled = await this.handleSingleMessage(
      client,
      rawBody,
      negotiatedVersion,
    )

    if (!handled.response) {
      return {
        statusCode: 202,
        protocolVersion: handled.protocolVersion,
      }
    }

    return {
      statusCode: 200,
      protocolVersion: handled.protocolVersion,
      body: handled.response,
    }
  }

  private async handleSingleMessage(
    client: AuthenticatedOpenClient,
    rawMessage: unknown,
    currentVersion: McpProtocolVersion,
  ): Promise<{
    protocolVersion: McpProtocolVersion
    response?: JsonRpcResponse
  }> {
    if (!this.isPlainObject(rawMessage)) {
      return {
        protocolVersion: currentVersion,
        response: this.errorResponse(
          null,
          JSON_RPC_ERROR_CODE.INVALID_REQUEST,
          'Invalid JSON-RPC message.',
        ),
      }
    }

    const hasId = Object.prototype.hasOwnProperty.call(rawMessage, 'id')
    const id = this.parseJsonRpcId(rawMessage.id)
    if (hasId && id === undefined) {
      return {
        protocolVersion: currentVersion,
        response: this.errorResponse(
          null,
          JSON_RPC_ERROR_CODE.INVALID_REQUEST,
          'JSON-RPC id must be a string, number, or null.',
        ),
      }
    }

    if (
      rawMessage.jsonrpc !== JSON_RPC_VERSION ||
      typeof rawMessage.method !== 'string' ||
      !rawMessage.method.trim()
    ) {
      return {
        protocolVersion: currentVersion,
        response: hasId
          ? this.errorResponse(
              id ?? null,
              JSON_RPC_ERROR_CODE.INVALID_REQUEST,
              'Invalid JSON-RPC 2.0 request envelope.',
            )
          : this.errorResponse(
              null,
              JSON_RPC_ERROR_CODE.INVALID_REQUEST,
              'Invalid JSON-RPC 2.0 request envelope.',
            ),
      }
    }

    const method = rawMessage.method.trim()
    const rawParams = rawMessage.params
    if (rawParams !== undefined && !this.isPlainObject(rawParams)) {
      if (!hasId) {
        return { protocolVersion: currentVersion }
      }
      return {
        protocolVersion: currentVersion,
        response: this.errorResponse(
          id ?? null,
          JSON_RPC_ERROR_CODE.INVALID_PARAMS,
          'JSON-RPC params must be an object.',
        ),
      }
    }

    const params = (rawParams ?? {}) as Record<string, unknown>

    // 无 id 属于 JSON-RPC Notification（例如 notifications/initialized），返回 202
    if (!hasId) {
      return { protocolVersion: currentVersion }
    }

    const responseId: JsonRpcId = id ?? null
    try {
      const dispatched = await this.dispatchMethod(
        client,
        method,
        params,
        responseId,
        currentVersion,
      )
      return {
        protocolVersion: dispatched.protocolVersion,
        response: {
          jsonrpc: JSON_RPC_VERSION,
          id: responseId,
          result: dispatched.result,
        },
      }
    } catch (error) {
      if (error instanceof McpRpcError) {
        return {
          protocolVersion: currentVersion,
          response: this.errorResponse(
            responseId,
            error.code,
            error.message,
            error.data,
          ),
        }
      }

      return {
        protocolVersion: currentVersion,
        response: this.errorResponse(
          responseId,
          JSON_RPC_ERROR_CODE.INTERNAL_ERROR,
          'Internal MCP server error.',
        ),
      }
    }
  }

  private async dispatchMethod(
    client: AuthenticatedOpenClient,
    method: string,
    params: Record<string, unknown>,
    id: JsonRpcId,
    currentVersion: McpProtocolVersion,
  ): Promise<{
    protocolVersion: McpProtocolVersion
    result: unknown
  }> {
    switch (method) {
      case 'initialize': {
        const startedAt = Date.now()
        const requestedVersion =
          typeof params.protocolVersion === 'string'
            ? params.protocolVersion
            : undefined
        const protocolVersion = this.negotiateProtocolVersion(
          requestedVersion ?? currentVersion,
        )
        const appInfo = resolveAppVersionInfo()
        try {
          await this.openPlatformKeyService.recordCall({
            keyId: client.keyId,
            keyPrefix: client.keyPrefix,
            ownerUserId: client.ownerUserId,
            householdId: client.householdId,
            method: 'MCP',
            path: '/api/v1/open/mcp#initialize',
            statusCode: 200,
            durationMs: Date.now() - startedAt,
            requestId: id === null ? null : String(id),
          })
        } catch {
          // 审计写入失败不阻断初始化握手
        }

        return {
          protocolVersion,
          result: {
            protocolVersion,
            capabilities: {
              tools: {
                listChanged: false,
              },
            },
            serverInfo: {
              name: 'couple-kitchen',
              version: appInfo.version,
            },
            instructions: SERVER_INSTRUCTIONS,
          },
        }
      }

      case 'ping':
        return {
          protocolVersion: currentVersion,
          result: {},
        }

      case 'tools/list':
        return {
          protocolVersion: currentVersion,
          result: {
            tools: this.mcpToolsService.listAuthorizedTools(client),
          },
        }

      case 'tools/call': {
        const toolName =
          typeof params.name === 'string' ? params.name.trim() : ''
        if (!toolName) {
          throw new McpRpcError(
            JSON_RPC_ERROR_CODE.INVALID_PARAMS,
            'tools/call requires a non-empty string "name".',
          )
        }

        const rawArguments = params.arguments
        if (rawArguments !== undefined && !this.isPlainObject(rawArguments)) {
          throw new McpRpcError(
            JSON_RPC_ERROR_CODE.INVALID_PARAMS,
            'tools/call "arguments" must be an object.',
          )
        }

        const result = await this.mcpToolsService.callTool(
          client,
          toolName,
          (rawArguments ?? {}) as Record<string, unknown>,
          id,
        )
        return {
          protocolVersion: currentVersion,
          result,
        }
      }

      default:
        throw new McpRpcError(
          JSON_RPC_ERROR_CODE.METHOD_NOT_FOUND,
          `Method not found: ${method}`,
        )
    }
  }

  private negotiateProtocolVersion(requested?: string): McpProtocolVersion {
    if (
      requested &&
      (SUPPORTED_MCP_PROTOCOL_VERSIONS as readonly string[]).includes(requested)
    ) {
      return requested as McpProtocolVersion
    }
    return DEFAULT_MCP_PROTOCOL_VERSION
  }

  private parseJsonRpcId(raw: unknown): JsonRpcId | undefined {
    if (
      raw === null ||
      typeof raw === 'string' ||
      (typeof raw === 'number' && Number.isFinite(raw))
    ) {
      return raw
    }
    return undefined
  }

  private isPlainObject(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
  }

  private errorResponse(
    id: JsonRpcId,
    code: number,
    message: string,
    data?: unknown,
  ): JsonRpcResponse {
    return {
      jsonrpc: JSON_RPC_VERSION,
      id,
      error: {
        code,
        message,
        ...(data !== undefined ? { data } : {}),
      },
    }
  }
}
