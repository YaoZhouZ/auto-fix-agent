import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Bug, BugStatus, Prisma, Project, ProjectVersion, ProjectVersionStatus, QaStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { CreateProjectVersionDto } from './dto/create-project-version.dto';
import { BugBoardStatus } from './dto/project-board-query.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { UpdateProjectVersionDto } from './dto/update-project-version.dto';
import { findProjectConfig, loadProjectConfigs, PreviewConfig, ProjectConfig } from './projects.config';

export type ProjectSource = 'DATABASE' | 'CONFIG';

export type ProjectVersionView = {
  id: string | null;
  projectId: string | null;
  projectKey: string;
  name: string;
  targetBranch: string;
  status: ProjectVersionStatus;
  description: string | null;
  source: ProjectSource;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type ProjectView = Omit<ProjectConfig, 'description' | 'defaultEnvironment'> & {
  id: string | null;
  name: string;
  description: string | null;
  defaultEnvironment: string | null;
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
      data: {
        ...this.toCreateData(createProjectDto),
        versions: {
          create: {
            name: '默认版本',
            targetBranch: createProjectDto.defaultBranch?.trim() || 'main',
          },
        },
      },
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
      data: {
        ...this.toCreateData({
          projectKey,
          name: updateProjectDto.name || this.defaultProjectName(configProject),
          description: updateProjectDto.description ?? undefined,
          repoUrl: updateProjectDto.repoUrl || configProject.repoUrl,
          defaultBranch: updateProjectDto.defaultBranch || configProject.defaultBranch,
          defaultEnvironment: updateProjectDto.defaultEnvironment ?? configProject.defaultEnvironment,
          validationCommands: updateProjectDto.validationCommands ?? configProject.validationCommands,
          previewConfig: updateProjectDto.previewConfig ?? configProject.preview,
          enabled: updateProjectDto.enabled ?? true,
        }),
        versions: {
          create: {
            name: '默认版本',
            targetBranch: updateProjectDto.defaultBranch || configProject.defaultBranch,
          },
        },
      },
    });

    return this.fromDatabase(project);
  }

  async listVersions(projectKey: string) {
    const project = await this.findProjectRecord(projectKey);
    if (!project) {
      const configProject = findProjectConfig(projectKey);
      if (!configProject) {
        throw new NotFoundException(`项目 ${projectKey} 不存在`);
      }

      return [this.fromConfigVersion(configProject)];
    }

    const versions = await this.prisma.projectVersion.findMany({
      where: { projectId: project.id },
      orderBy: { createdAt: 'desc' },
    });

    if (versions.length > 0) {
      return versions.map((version) => this.fromVersion(project, version));
    }

    return [await this.createDefaultVersion(project)];
  }

  async listActiveVersions(projectKey: string) {
    return (await this.listVersions(projectKey)).filter((version) => version.status === ProjectVersionStatus.ACTIVE);
  }

  async createVersion(projectKey: string, createProjectVersionDto: CreateProjectVersionDto) {
    const project = await this.findProjectRecord(projectKey);
    if (!project) {
      throw new BadRequestException('请先将 projects.json 兜底项目编辑迁移到数据库，再维护版本');
    }

    const version = await this.prisma.projectVersion.create({
      data: {
        projectId: project.id,
        name: createProjectVersionDto.name.trim(),
        targetBranch: createProjectVersionDto.targetBranch.trim(),
        status: createProjectVersionDto.status ?? ProjectVersionStatus.ACTIVE,
        description: createProjectVersionDto.description?.trim() || null,
      },
    });

    return this.fromVersion(project, version);
  }

  async updateVersion(projectKey: string, versionId: string, updateProjectVersionDto: UpdateProjectVersionDto) {
    const project = await this.findProjectRecordOrThrow(projectKey);
    const existingVersion = await this.prisma.projectVersion.findFirst({
      where: { id: versionId, projectId: project.id },
    });
    if (!existingVersion) {
      throw new NotFoundException(`版本 ${versionId} 不存在`);
    }

    const version = await this.prisma.projectVersion.update({
      where: { id: versionId },
      data: {
        ...(updateProjectVersionDto.name !== undefined ? { name: updateProjectVersionDto.name.trim() } : {}),
        ...(updateProjectVersionDto.targetBranch !== undefined ? { targetBranch: updateProjectVersionDto.targetBranch.trim() } : {}),
        ...(updateProjectVersionDto.status !== undefined ? { status: updateProjectVersionDto.status } : {}),
        ...(updateProjectVersionDto.description !== undefined ? { description: updateProjectVersionDto.description?.trim() || null } : {}),
      },
    });

    return this.fromVersion(project, version);
  }


  async getProjectBoard(projectKey: string) {
    const project = await this.findOrThrow(projectKey);
    const [versions, bugs] = await Promise.all([
      this.listVersions(projectKey),
      this.prisma.bug.findMany({
        where: { projectKey },
        include: this.bugBoardInclude(),
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return {
      project,
      stats: this.buildBugStats(bugs),
      versions: versions.map((version) => ({
        ...version,
        stats: this.buildBugStats(this.filterBugsByVersion(bugs, version.id)),
      })),
    };
  }

  async listVersionBugs(projectKey: string, versionId: string, status: BugBoardStatus = 'ALL') {
    const [project, versions] = await Promise.all([
      this.findOrThrow(projectKey),
      this.listVersions(projectKey),
    ]);
    const version = versions.find((item) => item.id === versionId || (!item.id && versionId === 'default'));
    if (!version) {
      throw new NotFoundException(`版本 ${versionId} 不存在`);
    }

    const where: Prisma.BugWhereInput = {
      projectKey,
      ...this.versionBugWhere(version.id),
      ...this.statusBugWhere(status),
    };

    const allVersionBugs = await this.prisma.bug.findMany({
      where: {
        projectKey,
        ...this.versionBugWhere(version.id),
      },
      include: this.bugBoardInclude(),
      orderBy: { createdAt: 'desc' },
    });
    const bugs = await this.prisma.bug.findMany({
      where,
      include: this.bugBoardInclude(),
      orderBy: { createdAt: 'desc' },
    });

    return {
      project,
      version,
      activeStatus: status,
      stats: this.buildBugStats(allVersionBugs),
      bugs,
    };
  }

  async resolveRuntimeConfig(input: {
    projectKey: string;
    repoUrl: string;
    targetBranch: string;
    projectVersionId?: string | null;
  }) {
    if (input.projectVersionId) {
      const version = await this.prisma.projectVersion.findUnique({
        where: { id: input.projectVersionId },
        include: { project: true },
      });
      if (!version) {
        throw new NotFoundException(`项目版本 ${input.projectVersionId} 不存在`);
      }

      return {
        projectKey: version.project.projectKey,
        repoUrl: version.project.repoUrl,
        defaultBranch: version.targetBranch,
        validationCommands: this.readStringArray(version.project.validationCommands),
        preview: this.readPreviewConfig(version.project.previewConfig),
        enabled: version.project.enabled,
        versionStatus: version.status,
      } satisfies ProjectConfig;
    }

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

  async resolveBugSubmissionConfig(input: {
    projectKey: string;
    repoUrl: string;
    targetBranch: string;
    projectVersionId?: string | null;
  }) {
    const runtimeConfig = await this.resolveRuntimeConfig(input);

    if (!runtimeConfig.enabled) {
      throw new BadRequestException(`项目 ${runtimeConfig.projectKey} 已禁用，不能继续提交新 Bug`);
    }

    if (runtimeConfig.versionStatus === ProjectVersionStatus.ARCHIVED) {
      throw new BadRequestException('该项目版本已归档，不能继续提交新 Bug');
    }

    return runtimeConfig;
  }


  private versionBugWhere(versionId: string | null): Prisma.BugWhereInput {
    return versionId ? { projectVersionId: versionId } : { projectVersionId: null };
  }

  private statusBugWhere(status: BugBoardStatus): Prisma.BugWhereInput {
    if (status === 'PENDING_FIX') {
      return { status: BugStatus.PENDING };
    }

    if (status === 'PROCESSING') {
      return { status: BugStatus.PROCESSING };
    }

    if (status === 'PENDING_QA') {
      return { qaStatus: QaStatus.PENDING_QA };
    }

    if (status === 'QA_REJECTED') {
      return { qaStatus: QaStatus.REJECTED };
    }

    if (status === 'RESOLVED') {
      return { OR: [{ status: BugStatus.RESOLVED }, { qaStatus: QaStatus.ACCEPTED }] };
    }

    if (status === 'FAILED') {
      return { status: BugStatus.FAILED };
    }

    return {};
  }

  private buildBugStats(bugs: Bug[]) {
    return {
      total: bugs.length,
      pendingFix: bugs.filter((bug) => bug.status === BugStatus.PENDING).length,
      processing: bugs.filter((bug) => bug.status === BugStatus.PROCESSING).length,
      pendingQa: bugs.filter((bug) => bug.qaStatus === QaStatus.PENDING_QA).length,
      rejected: bugs.filter((bug) => bug.qaStatus === QaStatus.REJECTED).length,
      resolved: bugs.filter((bug) => bug.status === BugStatus.RESOLVED || bug.qaStatus === QaStatus.ACCEPTED).length,
      failed: bugs.filter((bug) => bug.status === BugStatus.FAILED).length,
    };
  }

  private filterBugsByVersion(bugs: Bug[], versionId: string | null) {
    return bugs.filter((bug) => versionId ? bug.projectVersionId === versionId : bug.projectVersionId === null);
  }

  private bugBoardInclude() {
    return {
      reporter: {
        select: {
          id: true,
          username: true,
          displayName: true,
          role: true,
          enabled: true,
        },
      },
      assignee: {
        select: {
          id: true,
          username: true,
          displayName: true,
          role: true,
          enabled: true,
        },
      },
      projectVersion: {
        select: {
          id: true,
          name: true,
          targetBranch: true,
          status: true,
          description: true,
          project: {
            select: {
              projectKey: true,
              name: true,
            },
          },
        },
      },
    };
  }

  private async findProjectRecord(projectKey: string) {
    return this.prisma.project.findUnique({ where: { projectKey } });
  }

  private async findProjectRecordOrThrow(projectKey: string) {
    const project = await this.findProjectRecord(projectKey);
    if (!project) {
      throw new NotFoundException(`项目 ${projectKey} 不存在`);
    }

    return project;
  }

  private async createDefaultVersion(project: Project) {
    const version = await this.prisma.projectVersion.create({
      data: {
        projectId: project.id,
        name: '默认版本',
        targetBranch: project.defaultBranch,
      },
    });

    return this.fromVersion(project, version);
  }

  private toCreateData(createProjectDto: CreateProjectDto): Prisma.ProjectCreateInput {
    return {
      projectKey: createProjectDto.projectKey.trim(),
      name: createProjectDto.name.trim(),
      description: createProjectDto.description?.trim() || null,
      repoUrl: createProjectDto.repoUrl.trim(),
      defaultBranch: createProjectDto.defaultBranch?.trim() || 'main',
      defaultEnvironment: createProjectDto.defaultEnvironment?.trim() || null,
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
      ...(updateProjectDto.defaultEnvironment !== undefined ? { defaultEnvironment: updateProjectDto.defaultEnvironment?.trim() || null } : {}),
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
      defaultEnvironment: project.defaultEnvironment,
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
      defaultEnvironment: project.defaultEnvironment || null,
      validationCommands: project.validationCommands || [],
      preview: project.preview,
      enabled: project.enabled ?? true,
      source: 'CONFIG',
      createdAt: null,
      updatedAt: null,
    };
  }

  private fromVersion(project: Project, version: ProjectVersion): ProjectVersionView {
    return {
      id: version.id,
      projectId: project.id,
      projectKey: project.projectKey,
      name: version.name,
      targetBranch: version.targetBranch,
      status: version.status,
      description: version.description,
      source: 'DATABASE',
      createdAt: version.createdAt,
      updatedAt: version.updatedAt,
    };
  }

  private fromConfigVersion(project: ProjectConfig): ProjectVersionView {
    return {
      id: null,
      projectId: null,
      projectKey: project.projectKey,
      name: '默认版本',
      targetBranch: project.defaultBranch,
      status: ProjectVersionStatus.ACTIVE,
      description: 'projects.json 兜底版本',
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
