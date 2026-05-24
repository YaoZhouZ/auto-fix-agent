import { BugFailureReason } from '@prisma/client';
import { IsIn, IsOptional, IsString, MinLength } from 'class-validator';

export type BugListScope = 'ALL' | 'REPORTED_BY_ME' | 'ASSIGNED_TO_ME' | 'PENDING_QA_ME';
export type BugFailureReasonFilter = BugFailureReason | 'ALL';

export class ListBugsQueryDto {
  @IsOptional()
  @IsIn(['ALL', 'REPORTED_BY_ME', 'ASSIGNED_TO_ME', 'PENDING_QA_ME'])
  scope?: BugListScope;

  @IsOptional()
  @IsIn(['ALL', ...Object.values(BugFailureReason)])
  failureReason?: BugFailureReasonFilter;

  @IsOptional()
  @IsString()
  @MinLength(1)
  projectKey?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  versionId?: string;
}
