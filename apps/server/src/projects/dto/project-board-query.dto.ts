import { IsIn, IsOptional } from 'class-validator';

export type BugBoardStatus =
  | 'ALL'
  | 'PENDING_FIX'
  | 'PROCESSING'
  | 'PENDING_QA'
  | 'QA_REJECTED'
  | 'RESOLVED'
  | 'FAILED';

export class ProjectBoardQueryDto {
  @IsOptional()
  @IsIn(['ALL', 'PENDING_FIX', 'PROCESSING', 'PENDING_QA', 'QA_REJECTED', 'RESOLVED', 'FAILED'])
  status?: BugBoardStatus;
}
