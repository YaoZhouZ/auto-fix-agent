import { Module } from '@nestjs/common';
import { CodexRunnerModule } from '../runner/codex-runner.module';
import { PreviewAdapterService } from './preview-adapter.service';
import { PreviewDeploymentService } from './preview-deployment.service';

@Module({
  imports: [CodexRunnerModule],
  providers: [PreviewAdapterService, PreviewDeploymentService],
  exports: [PreviewDeploymentService],
})
export class PreviewModule {}
