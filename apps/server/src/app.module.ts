import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { BugsModule } from './bugs/bugs.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [PrismaModule, BugsModule],
  controllers: [AppController],
  providers: [],
})
export class AppModule {}
