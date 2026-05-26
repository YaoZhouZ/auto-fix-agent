import { Prisma } from '@prisma/client';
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
  versionStatus?: ProjectVersionStatus;
};


export function readPreviewConfig(value: Prisma.JsonValue | null): PreviewConfig | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return undefined;
  }

  const preview = value as Record<string, unknown>;
  const provider = preview.provider;
  if (provider !== 'STATIC_NGINX' && provider !== 'AI_STATIC') {
    return undefined;
  }

  return {
    provider,
    buildCommand: typeof preview.buildCommand === 'string' ? preview.buildCommand : undefined,
    distDir: typeof preview.distDir === 'string' ? preview.distDir : undefined,
    buildCommandHint: typeof preview.buildCommandHint === 'string' ? preview.buildCommandHint : undefined,
    artifactCandidates: Array.isArray(preview.artifactCandidates) ? preview.artifactCandidates.filter((item): item is string => typeof item === 'string') : undefined,
    allowModifyBuildConfig: typeof preview.allowModifyBuildConfig === 'boolean' ? preview.allowModifyBuildConfig : undefined,
  };
}
