import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export type PreviewProvider = 'MANUAL' | 'STATIC_NGINX';

export type PreviewConfig = {
  provider: PreviewProvider;
  buildCommand?: string;
  distDir?: string;
  deployRoot?: string;
  publicBaseUrl?: string;
};

export type ProjectConfig = {
  projectKey: string;
  repoUrl: string;
  defaultBranch: string;
  validationCommands: string[];
  preview?: PreviewConfig;
};

export function loadProjectConfigs() {
  const configPath = join(process.cwd(), 'config', 'projects.json');
  const raw = readFileSync(configPath, 'utf8');
  return JSON.parse(raw) as ProjectConfig[];
}

export function findProjectConfig(projectKey: string) {
  return loadProjectConfigs().find((project) => project.projectKey === projectKey);
}
