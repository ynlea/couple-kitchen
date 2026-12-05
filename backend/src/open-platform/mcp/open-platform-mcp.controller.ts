import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common'
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { OpenApiThrottlerGuard } from '../../common/throttling/open-api-throttler.guard'
import { CurrentOpenClient } from '../decorators/current-open-client.decorator'
import { OpenApiKeyGuard } from '../guards/open-api-key.guard'
import { AuthenticatedOpenClient } from '../types/authenticated-open-client'
import { OpenPlatformMcpService } from './open-platform-mcp.service'

interface McpHttpResponse {
  setHeader(name: string, value: string): unknown
  status(code: number): McpHttpResponse
  type(contentType: string): McpHttpResponse
  json(payload: unknown): unknown
  end(): unknown
}

@ApiTags('open-platform-mcp')
@ApiBearerAuth()
@UseGuards(OpenApiKeyGuard, OpenApiThrottlerGuard)
@Controller('open/mcp')
export class OpenPlatformMcpController {
  constructor(private readonly mcpService: OpenPlatformMcpService) {}

  @Post()
  @ApiOkResponse({
    description:
      'Stateless Streamable HTTP MCP endpoint handling JSON-RPC 2.0 requests.',
  })
  async handlePost(
    @CurrentOpenClient() client: AuthenticatedOpenClient,
    @Body() body: unknown,
    @Headers('mcp-protocol-version') protocolVersion: string | undefined,
    @Res() res: McpHttpResponse,
  ): Promise<void> {
    const handled = await this.mcpService.handleHttpPayload(
      client,
      body,
      protocolVersion,
    )

    res.setHeader('MCP-Protocol-Version', handled.protocolVersion)
    res.setHeader('Cache-Control', 'no-store')

    if (handled.statusCode === 202 || handled.body === undefined) {
      res.status(handled.statusCode).end()
      return
    }

    res
      .status(handled.statusCode)
      .type('application/json')
      .json(handled.body)
  }

  @Get()
  handleGet(@Res() res: McpHttpResponse): void {
    res.setHeader('Allow', 'POST')
    res.status(405).json({
      error: 'Method Not Allowed',
      message:
        'This stateless Streamable HTTP MCP endpoint does not offer an unsolicited SSE stream. Send JSON-RPC 2.0 messages via POST.',
    })
  }

  @Delete()
  handleDelete(@Res() res: McpHttpResponse): void {
    res.setHeader('Allow', 'POST')
    res.status(405).json({
      error: 'Method Not Allowed',
      message:
        'This MCP endpoint is stateless and does not maintain server-side sessions.',
    })
  }
}
