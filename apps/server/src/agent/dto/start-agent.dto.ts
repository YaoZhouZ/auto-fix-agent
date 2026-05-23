import { IsIn, IsOptional } from 'class-validator';

export type MockAgentResult = 'SUCCESS' | 'FAILED';
export type AgentRunnerType = 'MOCK' | 'CODEX';

export class StartAgentDto {
  @IsOptional()
  @IsIn(['SUCCESS', 'FAILED'])
  mockResult?: MockAgentResult;

  @IsOptional()
  @IsIn(['MOCK', 'CODEX'])
  runner?: AgentRunnerType;
}
