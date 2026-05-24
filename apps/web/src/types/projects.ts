import type { Bug } from './bugs';
export type PreviewProvider = 'MANUAL' | 'STATIC_NGINX' | 'AI_STATIC';

export type PreviewConfig = {
  provider: PreviewProvider;
  buildCommand?: string;
  distDir?: string;
  deployRoot?: string;
  publicBaseUrl?: string;
  buildCommandHint?: string;
  basePath?: string;
  artifactCandidates?: string[];
  allowModifyBuildConfig?: boolean;
};

export type ProjectSource = 'DATABASE' | 'CONFIG';
export type ProjectVersionStatus = 'ACTIVE' | 'ARCHIVED';

export type Project = {
  id: string | null;
  projectKey: string;
  name: string;
  description: string | null;
  repoUrl: string;
  defaultBranch: string;
  defaultEnvironment: string | null;
  validationCommands: string[];
  preview?: PreviewConfig;
  enabled: boolean;
  source: ProjectSource;
  createdAt: string | null;
  updatedAt: string | null;
};

export type ProjectPayload = {
  projectKey?: string;
  name: string;
  description?: string;
  repoUrl: string;
  defaultBranch: string;
  defaultEnvironment: string | null;
  validationCommands: string[];
  previewConfig?: PreviewConfig | null;
  enabled: boolean;
};


export type ProjectVersion = {
  id: string | null;
  projectId: string | null;
  projectKey: string;
  name: string;
  targetBranch: string;
  status: ProjectVersionStatus;
  description: string | null;
  source: ProjectSource;
  createdAt: string | null;
  updatedAt: string | null;
  project?: {
    projectKey: string;
    name: string;
  };
};

export type ProjectVersionPayload = {
  name: string;
  targetBranch: string;
  status: ProjectVersionStatus;
  description?: string;
};


export type BugBoardStatus = 'ALL' | 'PENDING_FIX' | 'PROCESSING' | 'PENDING_QA' | 'QA_REJECTED' | 'RESOLVED' | 'FAILED';

export type BugStats = {
  total: number;
  pendingFix: number;
  processing: number;
  pendingQa: number;
  rejected: number;
  resolved: number;
  failed: number;
};

export type ProjectVersionBoardItem = ProjectVersion & {
  stats: BugStats;
};

export type ProjectBoard = {
  project: Project;
  stats: BugStats;
  versions: ProjectVersionBoardItem[];
};


export type VersionBugBoard = {
  project: Project;
  version: ProjectVersion;
  activeStatus: BugBoardStatus;
  stats: BugStats;
  bugs: Bug[];
};
