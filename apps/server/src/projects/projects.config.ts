export type PreviewProvider = 'STATIC_NGINX' | 'AI_STATIC';
export type ProjectVersionStatus = 'ACTIVE' | 'ARCHIVED';

export type PreviewConfig = {
  provider: PreviewProvider;
  buildCommand?: string;
  distDir?: string;
  buildCommandHint?: string;
  artifactCandidates?: string[];
  allowModifyBuildConfig?: boolean;
};

export type RuntimeProjectConfig = {
  projectKey: string;
  repoUrl: string;
  defaultBranch: string;
  validationCommands: string[];
  preview?: PreviewConfig;
  enabled: boolean;
  versionStatus?: ProjectVersionStatus;
};
