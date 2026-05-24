import { Body, Controller, Delete, Get, MessageEvent, Param, Patch, Post, Query, Sse, UseGuards } from '@nestjs/common';
import { Observable, map, merge, of } from 'rxjs';
import { AgentService } from '../agent/agent.service';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUser } from '../auth/auth.service';
import { StartAgentDto } from '../agent/dto/start-agent.dto';
import { BugsService } from './bugs.service';
import { AssignBugDto } from './dto/assign-bug.dto';
import { CreateBugDto } from './dto/create-bug.dto';
import { ListBugsQueryDto } from './dto/list-bugs-query.dto';
import { ManualHandoffDto } from './dto/manual-handoff.dto';
import { RejectQaDto } from './dto/reject-qa.dto';
import { UpdateBugDto } from './dto/update-bug.dto';
import { UpdateBugStatusDto } from './dto/update-bug-status.dto';

@UseGuards(AuthGuard)
@Controller('bugs')
export class BugsController {
  constructor(
    private readonly bugsService: BugsService,
    private readonly agentService: AgentService,
  ) {}

  @Post()
  create(@Body() createBugDto: CreateBugDto, @CurrentUser() currentUser: AuthUser) {
    return this.bugsService.create(createBugDto, currentUser);
  }

  @Get()
  findAll(@Query() query: ListBugsQueryDto, @CurrentUser() currentUser: AuthUser) {
    return this.bugsService.findAll(query.scope, currentUser, query.failureReason, { projectKey: query.projectKey, versionId: query.versionId });
  }

  @Sse(':id/events')
  observeEvents(@Param('id') id: string): Observable<MessageEvent> {
    const snapshot$ = of(null).pipe(
      map(() => ({
        data: {
          type: 'snapshot',
          bugId: id,
        },
      })),
    );

    return merge(snapshot$, this.agentService.observeEvents(id).pipe(map((event) => ({ data: event }))));
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.bugsService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateBugDto: UpdateBugDto, @CurrentUser() currentUser: AuthUser) {
    return this.bugsService.update(id, updateBugDto, currentUser);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() updateBugStatusDto: UpdateBugStatusDto,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.bugsService.updateStatus(id, updateBugStatusDto.status, currentUser);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.bugsService.remove(id);
  }

  @Post(':id/start-agent')
  startAgent(@Param('id') id: string, @Body() startAgentDto: StartAgentDto) {
    return this.agentService.startMockRun(id, startAgentDto);
  }

  @Get(':id/runs')
  findRuns(@Param('id') id: string) {
    return this.agentService.findRuns(id);
  }

  @Post(':id/qa/accept')
  acceptQa(@Param('id') id: string) {
    return this.bugsService.acceptQa(id);
  }

  @Post(':id/qa/reject')
  rejectQa(@Param('id') id: string, @Body() rejectQaDto: RejectQaDto) {
    return this.bugsService.rejectQa(id, rejectQaDto);
  }

  @Patch(':id/assignee')
  assign(
    @Param('id') id: string,
    @Body() assignBugDto: AssignBugDto,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.bugsService.assign(id, assignBugDto, currentUser);
  }


  @Post(':id/manual-handoff')
  manualHandoff(@Param('id') id: string, @Body() manualHandoffDto: ManualHandoffDto) {
    return this.bugsService.manualHandoff(id, manualHandoffDto);
  }

  @Post(':id/cancel')
  cancel(@Param('id') id: string) {
    return this.bugsService.cancel(id);
  }

  @Post(':id/resolve')
  resolve(@Param('id') id: string) {
    return this.bugsService.resolve(id);
  }
}
