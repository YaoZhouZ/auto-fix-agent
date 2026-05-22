import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { BugsService } from './bugs.service';
import { CreateBugDto } from './dto/create-bug.dto';
import { UpdateBugDto } from './dto/update-bug.dto';

@Controller('bugs')
export class BugsController {
  constructor(private readonly bugsService: BugsService) {}

  @Post()
  create(@Body() createBugDto: CreateBugDto) {
    return this.bugsService.create(createBugDto);
  }

  @Get()
  findAll() {
    return this.bugsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.bugsService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateBugDto: UpdateBugDto) {
    return this.bugsService.update(id, updateBugDto);
  }

  @Post(':id/resolve')
  resolve(@Param('id') id: string) {
    return this.bugsService.resolve(id);
  }
}
