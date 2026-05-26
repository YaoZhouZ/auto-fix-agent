export type MergeDeliveryInput = {
  bugId: string;
  runId: string;
  workspacePath: string;
  targetBranch: string;
  branchName: string;
  title: string;
  validationCommands: string[];
  repoUrl: string;
};

export type MergeDeliveryLogInput = Pick<MergeDeliveryInput, 'bugId' | 'runId'>;
