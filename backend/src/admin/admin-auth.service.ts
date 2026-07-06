import { Injectable, UnauthorizedException } from '@nestjs/common'
import { AdminCredentialService } from '../auth/admin-credential.service'
import { JwtTokenService } from '../auth/jwt-token.service'
import { PrismaService } from '../prisma/prisma.service'
import {
  AdminHouseholdDto,
  AdminLoginDto,
  AdminSessionResponseDto,
  ChangeAdminCredentialDto,
  AdminCredentialUpdatedResponseDto
} from './dto/admin-auth.dto'

@Injectable()
export class AdminAuthService {
  constructor (
    private readonly prisma: PrismaService,
    private readonly adminCredentialService: AdminCredentialService,
    private readonly jwtTokenService: JwtTokenService
  ) {}

  async login (dto: AdminLoginDto): Promise<AdminSessionResponseDto> {
    const household = await this.prisma.household.findUnique({
      where: {
        inviteCode: dto.inviteCode.trim()
      },
      select: {
        id: true,
        name: true,
        inviteCode: true,
        adminCredentialHash: true
      }
    })

    if (!household || !this.adminCredentialService.verifyCredential(dto.credential, household.adminCredentialHash)) {
      throw new UnauthorizedException('Invite code or admin credential is invalid.')
    }

    return {
      accessToken: this.jwtTokenService.signWebAdminToken({
        householdId: household.id
      }),
      household: this.toHouseholdDto(household)
    }
  }

  async getSession (householdId: string): Promise<{ household: AdminHouseholdDto }> {
    const household = await this.prisma.household.findUnique({
      where: {
        id: householdId
      },
      select: {
        id: true,
        name: true,
        inviteCode: true
      }
    })

    if (!household) {
      throw new UnauthorizedException('Invalid Web admin token.')
    }

    return {
      household: this.toHouseholdDto(household)
    }
  }

  async changeCredential (
    householdId: string,
    dto: ChangeAdminCredentialDto
  ): Promise<AdminCredentialUpdatedResponseDto> {
    const household = await this.prisma.household.findUnique({
      where: {
        id: householdId
      },
      select: {
        id: true,
        adminCredentialHash: true
      }
    })

    if (!household || !this.adminCredentialService.verifyCredential(dto.currentCredential, household.adminCredentialHash)) {
      throw new UnauthorizedException('Current admin credential is invalid.')
    }

    const updated = await this.prisma.household.update({
      where: {
        id: household.id
      },
      data: {
        adminCredentialHash: this.adminCredentialService.hashCredential(dto.nextCredential),
        adminCredentialUpdatedAt: new Date()
      },
      select: {
        adminCredentialUpdatedAt: true
      }
    })

    return {
      updatedAt: updated.adminCredentialUpdatedAt?.toISOString() ?? new Date().toISOString()
    }
  }

  private toHouseholdDto (household: AdminHouseholdDto): AdminHouseholdDto {
    return {
      id: household.id,
      name: household.name,
      inviteCode: household.inviteCode
    }
  }
}
