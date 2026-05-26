import type { PreviewConfig } from '../projects.config';
import { OptionalObjectField, OptionalProjectTextField, OptionalStringArrayField, RequiredProjectTextField } from './project-field-decorators';

export class CreateProjectDto {
  @RequiredProjectTextField(64)
  projectKey!: string;

  @RequiredProjectTextField(100)
  name!: string;

  @OptionalProjectTextField(500)
  description?: string;

  @RequiredProjectTextField()
  repoUrl!: string;

  @OptionalProjectTextField(500)
  defaultEnvironment?: string;

  @OptionalStringArrayField()
  validationCommands?: string[];

  @OptionalObjectField()
  previewConfig?: PreviewConfig;
}
