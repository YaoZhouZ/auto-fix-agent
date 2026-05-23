import { Body, Controller, Delete, Get, MessageEvent, Param, Patch, Post, Sse, UseGuards } from '@nestjs/common';
import { Observable, map, merge, of } from 'rxjs';
import { AgentService } from '../agent/agent.service';
import { AuthGuard } from '../auth/auth.guard';
import { StartAgentDto } from '../agent/dto/start-agent.dto';
import { BugsService } from './bugs.service';
import { CreateBugDto } from './dto/create-bug.dto';
import { RejectQaDto } from './dto/reject-qa.dto';
import { UpdateBugDto } from './dto/update-bug.dto';
import { UpdatePreviewUrlDto } from './dto/update-preview-url.dto';

@UseGuards(AuthGuard)
@Controller('bugs')
export class BugsController {
  constructor(
    private readonly bugsService: BugsService,
    private readonly agentService: AgentService,
  ) {}

  @Post()
  create(@Body() createBugDto: CreateBugDto) {
    return this.bugsService.create(createBugDto);
  }

  @Get()
  findAll() {
    return this.bugsService.findAll();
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
  update(@Param('id') id: string, @Body() updateBugDto: UpdateBugDto) {
    return this.bugsService.update(id, updateBugDto);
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

  @Patch(':id/preview-url')
  updatePreviewUrl(@Param('id') id: string, @Body() updatePreviewUrlDto: UpdatePreviewUrlDto) {
    return this.bugsService.updatePreviewUrl(id, updatePreviewUrlDto);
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
