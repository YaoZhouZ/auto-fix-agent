import { ProjectVersionStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateProjectVersionDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  targetBranch?: string;

  @IsOptional()
  @IsEnum(ProjectVersionStatus)
  status?: ProjectVersionStatus;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
