import { BugFailureReason } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class ManualHandoffDto {
  @IsEnum(BugFailureReason)
  reason!: BugFailureReason;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  detail?: string;
}
