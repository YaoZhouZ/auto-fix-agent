import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';

export class UpdateBugDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  title?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  description?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  reproduceSteps?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  expectedResult?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  actualResult?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  environment?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  projectVersionId?: string | null;

  @IsOptional()
  @IsString()
  @MinLength(1)
  projectKey?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  repoUrl?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  targetBranch?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  assigneeId?: string | null;

  @IsOptional()
  @Transform(({ value }) => value === undefined || value === null || value === '' ? value : Number(value))
  @IsInt()
  @Min(1)
  @Max(10)
  maxRetries?: number;
}
