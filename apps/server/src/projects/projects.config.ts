import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export type PreviewProvider = 'MANUAL' | 'STATIC_NGINX' | 'AI_STATIC';
export type ProjectVersionStatus = 'ACTIVE' | 'ARCHIVED';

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

export type ProjectConfig = {
  projectKey: string;
  name?: string;
  description?: string;
  repoUrl: string;
  defaultBranch: string;
  defaultEnvironment?: string;
  validationCommands: string[];
  preview?: PreviewConfig;
  enabled?: boolean;
  versionStatus?: ProjectVersionStatus;
};

export function loadProjectConfigs() {
  const configPath = resolveProjectsConfigPath();
  const raw = readFileSync(configPath, 'utf8');
  const configs = JSON.parse(raw) as unknown;

  if (!Array.isArray(configs)) {
    throw new Error(`项目配置格式错误：${configPath} 必须是项目配置数组`);
  }

  return configs as ProjectConfig[];
}

function resolveProjectsConfigPath() {
  const candidates = [
    join(process.cwd(), 'config', 'projects.json'),
    join(process.cwd(), 'apps', 'server', 'config', 'projects.json'),
  ];

  const configPath = candidates.find((candidate) => existsSync(candidate));
  if (!configPath) {
    throw new Error(`项目配置文件不存在：${candidates.join(' 或 ')}`);
  }

  return configPath;
}

export function findProjectConfig(projectKey: string) {
  return loadProjectConfigs().find((project) => project.projectKey === projectKey);
}
