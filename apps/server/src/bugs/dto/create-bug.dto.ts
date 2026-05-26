import { OptionalRetryCountField, OptionalTextField, RequiredTextField } from './bug-field-decorators';

export class CreateBugDto {
  @RequiredTextField()
  title!: string;

  @RequiredTextField()
  description!: string;

  @RequiredTextField()
  reproduceSteps!: string;

  @RequiredTextField()
  expectedResult!: string;

  @RequiredTextField()
  actualResult!: string;

  @RequiredTextField()
  environment!: string;

  @RequiredTextField()
  projectVersionId!: string;

  @RequiredTextField()
  projectKey!: string;

  @OptionalTextField()
  repoUrl?: string;

  @OptionalTextField()
  targetBranch?: string;

  @OptionalTextField()
  assigneeId?: string | null;

  @OptionalRetryCountField()
  maxRetries?: number;
}
