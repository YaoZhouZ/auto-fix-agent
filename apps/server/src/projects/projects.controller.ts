import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthGuard } from '../auth/auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { CreateProjectDto } from './dto/create-project.dto';
import { CreateProjectVersionDto } from './dto/create-project-version.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { UpdateProjectVersionDto } from './dto/update-project-version.dto';
import { ProjectsService } from './projects.service';

@UseGuards(AuthGuard)
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get()
  list() {
    return this.projectsService.list();
  }

  @Get(':projectKey/board')
  getProjectBoard(@Param('projectKey') projectKey: string) {
    return this.projectsService.getProjectBoard(projectKey);
  }

  @Get(':projectKey/versions')
  listVersions(@Param('projectKey') projectKey: string) {
    return this.projectsService.listVersions(projectKey);
  }

  @Get(':projectKey/versions/active')
  listActiveVersions(@Param('projectKey') projectKey: string) {
    return this.projectsService.listActiveVersions(projectKey);
  }

  @Post(':projectKey/versions')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  createVersion(
    @Param('projectKey') projectKey: string,
    @Body() createProjectVersionDto: CreateProjectVersionDto,
  ) {
    return this.projectsService.createVersion(projectKey, createProjectVersionDto);
  }

  @Get(':projectKey/versions/:versionId')
  findVersion(
    @Param('projectKey') projectKey: string,
    @Param('versionId') versionId: string,
  ) {
    return this.projectsService.findVersion(projectKey, versionId);
  }

  @Patch(':projectKey/versions/:versionId')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  updateVersion(
    @Param('projectKey') projectKey: string,
    @Param('versionId') versionId: string,
    @Body() updateProjectVersionDto: UpdateProjectVersionDto,
  ) {
    return this.projectsService.updateVersion(projectKey, versionId, updateProjectVersionDto);
  }

  @Delete(':projectKey/versions/:versionId')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  removeVersion(
    @Param('projectKey') projectKey: string,
    @Param('versionId') versionId: string,
  ) {
    return this.projectsService.removeVersion(projectKey, versionId);
  }

  @Get(':projectKey')
  find(@Param('projectKey') projectKey: string) {
    return this.projectsService.findOrThrow(projectKey);
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  create(@Body() createProjectDto: CreateProjectDto) {
    return this.projectsService.create(createProjectDto);
  }

  @Patch(':projectKey')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  update(@Param('projectKey') projectKey: string, @Body() updateProjectDto: UpdateProjectDto) {
    return this.projectsService.update(projectKey, updateProjectDto);
  }

  @Delete(':projectKey')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  remove(@Param('projectKey') projectKey: string) {
    return this.projectsService.remove(projectKey);
  }
}
