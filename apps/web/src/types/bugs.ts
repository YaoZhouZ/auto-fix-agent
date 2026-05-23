export type BugStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'PR_READY'
  | 'FAILED'
  | 'RESOLVED'
  | 'CANCELED';

export type AgentRunStatus = 'RUNNING' | 'SUCCESS' | 'FAILED' | 'CANCELED';
export type QaStatus = 'NOT_READY' | 'PENDING_QA' | 'ACCEPTED' | 'REJECTED';

export type AgentRun = {
  id: string;
  bugId: string;
  status: AgentRunStatus;
  workspacePath: string;
  branchName: string;
  prompt: string;
  logs: string;
  changedFiles: unknown;
  errorMessage: string | null;
  startedAt: string;
  finishedAt: string | null;
};

export type Bug = {
  id: string;
  title: string;
  description: string;
  reproduceSteps: string;
  expectedResult: string;
  actualResult: string;
  environment: string;
  projectKey: string;
  repoUrl: string;
  targetBranch: string;
  status: BugStatus;
  retryCount: number;
  maxRetries: number;
  prUrl: string | null;
  branchName: string | null;
  commitSha: string | null;
  reviewUrl: string | null;
  previewUrl: string | null;
  qaStatus: QaStatus;
  qaFeedback: string | null;
  agentSummary: string | null;
  createdAt: string;
  updatedAt: string;
  runs?: AgentRun[];
};

export type CreateBugPayload = {
  title: string;
  description: string;
  reproduceSteps: string;
  expectedResult: string;
  actualResult: string;
  environment: string;
  projectKey: string;
  repoUrl: string;
  targetBranch: string;
  maxRetries: number;
};

export type UpdateBugPayload = CreateBugPayload;

export type MockAgentResult = 'SUCCESS' | 'FAILED';
export type AgentRunnerType = 'MOCK' | 'CODEX';

export type StartAgentPayload = {
  mockResult?: MockAgentResult;
  runner?: AgentRunnerType;
};
