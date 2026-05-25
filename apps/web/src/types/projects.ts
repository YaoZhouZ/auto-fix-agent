export type PreviewProvider = 'STATIC_NGINX' | 'AI_STATIC';

export type PreviewConfig = {
  provider: PreviewProvider;
  buildCommand?: string;
  distDir?: string;
  buildCommandHint?: string;
  artifactCandidates?: string[];
  allowModifyBuildConfig?: boolean;
};

export type PreviewConfigForm = {
  enabled: boolean;
  provider: PreviewProvider;
  buildCommand: string;
  distDir: string;
  buildCommandHint: string;
  artifactCandidatesText: string;
  allowModifyBuildConfig: boolean;
};

export type ProjectVersionStatus = 'ACTIVE' | 'ARCHIVED';

export type Project = {
  id: string;
  projectKey: string;
  name: string;
  description: string | null;
  repoUrl: string;
  defaultEnvironment: string | null;
  versionCount: number;
  validationCommands: string[];
  preview?: PreviewConfig;
  createdAt: string;
  updatedAt: string;
};

export type ProjectPayload = {
  projectKey?: string;
  name: string;
  description?: string;
  repoUrl: string;
  defaultEnvironment: string | null;
  validationCommands: string[];
  previewConfig?: PreviewConfig | null;
};

export type ProjectVersion = {
  id: string;
  projectId: string;
  projectKey: string;
  name: string;
  targetBranch: string;
  status: ProjectVersionStatus;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  project?: {
    projectKey: string;
    name: string;
  };
};

export type ProjectVersionPayload = {
  name: string;
  targetBranch: string;
  description?: string;
};


export type BugStats = {
  total: number;
  pendingFix: number;
  processing: number;
  pendingQa: number;
  rejected: number;
  resolved: number;
  failed: number;
};

export type ProjectBoard = {
  project: Project;
  stats: BugStats;
  versions: ProjectVersion[];
};
