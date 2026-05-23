import { IsString, IsUrl, MinLength } from 'class-validator';

export class UpdatePreviewUrlDto {
  @IsString()
  @MinLength(1)
  @IsUrl({ require_tld: false })
  previewUrl!: string;
}
