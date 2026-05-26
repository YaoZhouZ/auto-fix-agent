import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';

export class CreateBugDto {
  @IsString()
  @MinLength(1)
  title!: string;

  @IsString()
  @MinLength(1)
  description!: string;

  @IsString()
  @MinLength(1)
  reproduceSteps!: string;

  @IsString()
  @MinLength(1)
  expectedResult!: string;

  @IsString()
  @MinLength(1)
  actualResult!: string;

  @IsString()
  @MinLength(1)
  environment!: string;

  @IsString()
  @MinLength(1)
  projectVersionId!: string;

  @IsString()
  @MinLength(1)
  projectKey!: string;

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
