import { IsOptional, IsString, MinLength } from 'class-validator';

export class AssignBugDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  assigneeId?: string | null;
}
