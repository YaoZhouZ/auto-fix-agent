export function bugInclude() {
  return {
    reporter: {
      select: {
        id: true,
        username: true,
        displayName: true,
        role: true,
        enabled: true,
      },
    },
    assignee: {
      select: {
        id: true,
        username: true,
        displayName: true,
        role: true,
        enabled: true,
      },
    },
    manualHandoffUser: {
      select: {
        id: true,
        username: true,
        displayName: true,
        role: true,
        enabled: true,
      },
    },
    projectVersion: {
      select: {
        id: true,
        name: true,
        targetBranch: true,
        status: true,
        description: true,
        project: {
          select: {
            projectKey: true,
            name: true,
          },
        },
      },
    },
    attachments: {
      orderBy: { createdAt: 'asc' as const },
    },
  };
}

export function bugIncludeWithRuns() {
  return {
    ...bugInclude(),
    runs: {
      orderBy: { startedAt: 'desc' as const },
    },
  };
}
