import { IsArray, IsBoolean, IsObject, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import type { PreviewConfig } from '../projects.config';

export class CreateProjectDto {
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  projectKey!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsString()
  @MinLength(1)
  repoUrl!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  defaultEnvironment?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  defaultBranch?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  validationCommands?: string[];

  @IsOptional()
  @IsObject()
  previewConfig?: PreviewConfig;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}
