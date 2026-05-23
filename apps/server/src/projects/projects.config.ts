import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export type ProjectConfig = {
  projectKey: string;
  repoUrl: string;
  defaultBranch: string;
  validationCommands: string[];
};

export function loadProjectConfigs() {
  const configPath = join(process.cwd(), 'config', 'projects.json');
  const raw = readFileSync(configPath, 'utf8');
  return JSON.parse(raw) as ProjectConfig[];
}

export function findProjectConfig(projectKey: string) {
  return loadProjectConfigs().find((project) => project.projectKey === projectKey);
}
