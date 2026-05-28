import type { AuthUser } from './auth';
import type { ProjectVersion } from './projects';

export type BugFailureReason = 'CODEX_TIMEOUT' | 'MERGE_CONFLICT' | 'BUILD_FAILED' | 'PERMISSION_DENIED' | 'PREVIEW_FAILED' | 'QA_REJECTED' | 'MANUAL_HANDOFF' | 'UNKNOWN';

export type BugStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'PENDING_QA'
  | 'QA_REJECTED'
  | 'FAILED'
  | 'RESOLVED'
  | 'CANCELED';

export type AgentRunStatus = 'RUNNING' | 'SUCCESS' | 'FAILED' | 'CANCELED';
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
  diffText: string | null;
  diffTooLarge: boolean;
  errorMessage: string | null;
  startedAt: string;
  finishedAt: string | null;
};

export type BugAttachment = {
  id: string;
  bugId: string;
  originalName: string;
  filename: string;
  mimeType: string;
  size: number;
  path: string;
  createdAt: string;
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
  manualProcessing: boolean;
  retryCount: number;
  maxRetries: number;
  prUrl: string | null;
  branchName: string | null;
  commitSha: string | null;
  reviewUrl: string | null;
  previewUrl: string | null;
  qaFeedback: string | null;
  agentSummary: string | null;
  reporterId: string | null;
  assigneeId: string | null;
  reporter: AuthUser | null;
  assignee: AuthUser | null;
  manualHandoffUser: AuthUser | null;
  manualHandoffAt: string | null;
  createdAt: string;
  updatedAt: string;
  attachments?: BugAttachment[];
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
  attachments?: File[];
};

export type UpdateBugPayload = CreateBugPayload;

export type StartAgentPayload = Record<string, never>;
