import type { PreviewConfig } from '../projects.config';
import { OptionalObjectField, OptionalProjectTextField, OptionalStringArrayField } from './project-field-decorators';

export class UpdateProjectDto {
  @OptionalProjectTextField(100, true)
  name?: string;

  @OptionalProjectTextField(500)
  description?: string;

  @OptionalProjectTextField(undefined, true)
  repoUrl?: string;

  @OptionalProjectTextField(500)
  defaultEnvironment?: string;

  @OptionalStringArrayField()
  validationCommands?: string[];

  @OptionalObjectField()
  previewConfig?: PreviewConfig | null;
}
