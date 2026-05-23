import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthGuard } from '../auth/auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { ProjectsService } from './projects.service';

@UseGuards(AuthGuard)
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get()
  list() {
    return this.projectsService.list();
  }

  @Get('enabled')
  listEnabled() {
    return this.projectsService.listEnabled();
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
}
