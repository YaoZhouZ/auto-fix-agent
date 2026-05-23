import { Injectable } from '@nestjs/common';
import { findProjectConfig, loadProjectConfigs, ProjectConfig } from './projects.config';

@Injectable()
export class ProjectsService {
  find(projectKey: string) {
    return findProjectConfig(projectKey) ?? null;
  }

  list() {
    return loadProjectConfigs();
  }

  resolveRuntimeConfig(input: {
    projectKey: string;
    repoUrl: string;
    targetBranch: string;
  }) {
    const projectConfig = this.find(input.projectKey);

    return {
      projectKey: input.projectKey,
      repoUrl: projectConfig?.repoUrl || input.repoUrl,
      defaultBranch: projectConfig?.defaultBranch || input.targetBranch,
      validationCommands: projectConfig?.validationCommands?.filter(Boolean) || [],
      preview: projectConfig?.preview,
    } satisfies ProjectConfig;
  }
}
