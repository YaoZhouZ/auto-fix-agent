import { OptionalRetryCountField, OptionalTextField } from './bug-field-decorators';

export class UpdateBugDto {
  @OptionalTextField()
  title?: string;

  @OptionalTextField()
  description?: string;

  @OptionalTextField()
  reproduceSteps?: string;

  @OptionalTextField()
  expectedResult?: string;

  @OptionalTextField()
  actualResult?: string;

  @OptionalTextField()
  environment?: string;

  @OptionalTextField()
  projectVersionId?: string | null;

  @OptionalTextField()
  projectKey?: string;

  @OptionalTextField()
  repoUrl?: string;

  @OptionalTextField()
  targetBranch?: string;

  @OptionalTextField()
  assigneeId?: string | null;

  @OptionalRetryCountField()
  maxRetries?: number;
}
