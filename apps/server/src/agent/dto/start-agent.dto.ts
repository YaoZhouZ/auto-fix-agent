import { IsIn, IsOptional } from 'class-validator';

export type MockAgentResult = 'SUCCESS' | 'FAILED';

export class StartAgentDto {
  @IsOptional()
  @IsIn(['SUCCESS', 'FAILED'])
  mockResult?: MockAgentResult;
}
