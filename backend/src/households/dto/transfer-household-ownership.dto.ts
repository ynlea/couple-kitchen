import { ApiProperty } from "@nestjs/swagger";
import { IsString, MinLength } from "class-validator";

export class TransferHouseholdOwnershipDto {
  @ApiProperty({
    description: "The user id of another member in the current household.",
  })
  @IsString()
  @MinLength(1)
  targetUserId!: string;
}
