import type { AuthUser } from './auth';
import type { ProjectVersion } from './projects';

export type BugFailureReason = 'CODEX_TIMEOUT' | 'MERGE_CONFLICT' | 'BUILD_FAILED' | 'PERMISSION_DENIED' | 'PREVIEW_FAILED' | 'QA_REJECTED' | 'MANUAL_HANDOFF' | 'UNKNOWN';

export type BugStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'PR_READY'
  | 'FAILED'
  | 'RESOLVED'
  | 'CANCELED';

export type AgentRunStatus = 'RUNNING' | 'SUCCESS' | 'FAILED' | 'CANCELED';
export type QaStatus = 'NOT_READY' | 'PENDING_QA' | 'ACCEPTED' | 'REJECTED';
export type BugListScope = 'ALL' | 'REPORTED_BY_ME' | 'ASSIGNED_TO_ME' | 'PENDING_QA_ME';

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
  projectVersionId: string | null;
  projectVersion: ProjectVersion | null;
  failureReason: BugFailureReason | null;
  failureDetail: string | null;
  repoUrl?: string;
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
  reporterId: string | null;
  assigneeId: string | null;
  reporter: AuthUser | null;
  assignee: AuthUser | null;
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
  projectVersionId: string;
  repoUrl?: string;
  targetBranch?: string;
  assigneeId?: string | null;
  maxRetries: number;
};

export type UpdateBugPayload = CreateBugPayload;

export type MockAgentResult = 'SUCCESS' | 'FAILED';
export type AgentRunnerType = 'MOCK' | 'CODEX';

export type StartAgentPayload = {
  mockResult?: MockAgentResult;
  runner?: AgentRunnerType;
};
