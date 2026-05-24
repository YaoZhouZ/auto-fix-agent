import { BugStatus } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class UpdateBugStatusDto {
  @IsEnum(BugStatus)
  status!: BugStatus;
}
