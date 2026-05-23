import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Project } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { findProjectConfig, loadProjectConfigs, PreviewConfig, ProjectConfig } from './projects.config';

export type ProjectSource = 'DATABASE' | 'CONFIG';

export type ProjectView = Omit<ProjectConfig, 'description'> & {
  id: string | null;
  name: string;
  description: string | null;
  enabled: boolean;
  source: ProjectSource;
  createdAt: Date | null;
  updatedAt: Date | null;
};

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async find(projectKey: string) {
    const project = await this.prisma.project.findUnique({ where: { projectKey } });
    if (project) {
      return this.fromDatabase(project);
    }

    const config = findProjectConfig(projectKey);
    return config ? this.fromConfig(config) : null;
  }

  async findOrThrow(projectKey: string) {
    const project = await this.find(projectKey);
    if (!project) {
      throw new NotFoundException(`项目 ${projectKey} 不存在`);
    }

    return project;
  }

  async list() {
    const [databaseProjects, configProjects] = await Promise.all([
      this.prisma.project.findMany({ orderBy: { createdAt: 'desc' } }),
      Promise.resolve(loadProjectConfigs()),
    ]);
    const databaseProjectKeys = new Set(databaseProjects.map((project) => project.projectKey));

    return [
      ...databaseProjects.map((project) => this.fromDatabase(project)),
      ...configProjects
        .filter((project) => !databaseProjectKeys.has(project.projectKey))
        .map((project) => this.fromConfig(project)),
    ];
  }

  async listEnabled() {
    return (await this.list()).filter((project) => project.enabled);
  }

  async create(createProjectDto: CreateProjectDto) {
    const existing = await this.find(createProjectDto.projectKey);
    if (existing) {
      throw new BadRequestException(`项目 ${createProjectDto.projectKey} 已存在`);
    }

    const project = await this.prisma.project.create({
      data: this.toCreateData(createProjectDto),
    });

    return this.fromDatabase(project);
  }

  async update(projectKey: string, updateProjectDto: UpdateProjectDto) {
    const existingProject = await this.prisma.project.findUnique({ where: { projectKey } });
    if (existingProject) {
      const project = await this.prisma.project.update({
        where: { projectKey },
        data: this.toUpdateData(updateProjectDto),
      });

      return this.fromDatabase(project);
    }

    const configProject = findProjectConfig(projectKey);
    if (!configProject) {
      throw new NotFoundException(`项目 ${projectKey} 不存在`);
    }

    const project = await this.prisma.project.create({
      data: this.toCreateData({
        projectKey,
        name: updateProjectDto.name || this.defaultProjectName(configProject),
        description: updateProjectDto.description ?? undefined,
        repoUrl: updateProjectDto.repoUrl || configProject.repoUrl,
        defaultBranch: updateProjectDto.defaultBranch || configProject.defaultBranch,
        validationCommands: updateProjectDto.validationCommands ?? configProject.validationCommands,
        previewConfig: updateProjectDto.previewConfig ?? configProject.preview,
        enabled: updateProjectDto.enabled ?? true,
      }),
    });

    return this.fromDatabase(project);
  }

  async resolveRuntimeConfig(input: {
    projectKey: string;
    repoUrl: string;
    targetBranch: string;
  }) {
    const projectConfig = await this.find(input.projectKey);

    return {
      projectKey: input.projectKey,
      repoUrl: projectConfig?.repoUrl || input.repoUrl,
      defaultBranch: projectConfig?.defaultBranch || input.targetBranch,
      validationCommands: projectConfig?.validationCommands?.filter(Boolean) || [],
      preview: projectConfig?.preview,
      enabled: projectConfig?.enabled ?? true,
    } satisfies ProjectConfig;
  }

  private toCreateData(createProjectDto: CreateProjectDto): Prisma.ProjectCreateInput {
    return {
      projectKey: createProjectDto.projectKey.trim(),
      name: createProjectDto.name.trim(),
      description: createProjectDto.description?.trim() || null,
      repoUrl: createProjectDto.repoUrl.trim(),
      defaultBranch: createProjectDto.defaultBranch?.trim() || 'main',
      validationCommands: this.normalizeValidationCommands(createProjectDto.validationCommands),
      previewConfig: this.toJsonOrNull(createProjectDto.previewConfig),
      enabled: createProjectDto.enabled ?? true,
    };
  }

  private toUpdateData(updateProjectDto: UpdateProjectDto): Prisma.ProjectUpdateInput {
    return {
      ...(updateProjectDto.name !== undefined ? { name: updateProjectDto.name.trim() } : {}),
      ...(updateProjectDto.description !== undefined ? { description: updateProjectDto.description?.trim() || null } : {}),
      ...(updateProjectDto.repoUrl !== undefined ? { repoUrl: updateProjectDto.repoUrl.trim() } : {}),
      ...(updateProjectDto.defaultBranch !== undefined ? { defaultBranch: updateProjectDto.defaultBranch.trim() } : {}),
      ...(updateProjectDto.validationCommands !== undefined ? { validationCommands: this.normalizeValidationCommands(updateProjectDto.validationCommands) } : {}),
      ...(updateProjectDto.previewConfig !== undefined ? { previewConfig: this.toJsonOrNull(updateProjectDto.previewConfig) } : {}),
      ...(updateProjectDto.enabled !== undefined ? { enabled: updateProjectDto.enabled } : {}),
    };
  }

  private normalizeValidationCommands(commands: string[] = []) {
    return commands.map((command) => command.trim()).filter(Boolean);
  }

  private toJsonOrNull(value: PreviewConfig | null | undefined) {
    return value === undefined || value === null ? Prisma.JsonNull : value as Prisma.InputJsonValue;
  }

  private fromDatabase(project: Project): ProjectView {
    return {
      id: project.id,
      projectKey: project.projectKey,
      name: project.name,
      description: project.description,
      repoUrl: project.repoUrl,
      defaultBranch: project.defaultBranch,
      validationCommands: this.readStringArray(project.validationCommands),
      preview: this.readPreviewConfig(project.previewConfig),
      enabled: project.enabled,
      source: 'DATABASE',
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
    };
  }

  private fromConfig(project: ProjectConfig): ProjectView {
    return {
      id: null,
      projectKey: project.projectKey,
      name: project.name || this.defaultProjectName(project),
      description: project.description || null,
      repoUrl: project.repoUrl,
      defaultBranch: project.defaultBranch,
      validationCommands: project.validationCommands || [],
      preview: project.preview,
      enabled: project.enabled ?? true,
      source: 'CONFIG',
      createdAt: null,
      updatedAt: null,
    };
  }

  private readStringArray(value: Prisma.JsonValue) {
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  }

  private readPreviewConfig(value: Prisma.JsonValue | null) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return undefined;
    }

    return value as PreviewConfig;
  }

  private defaultProjectName(project: Pick<ProjectConfig, 'projectKey'>) {
    return project.projectKey;
  }
}
