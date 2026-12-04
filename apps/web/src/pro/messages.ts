import type { Locale } from '@/i18n/locales';
import type { MessageTree } from '@/i18n/messages';

// The English of the Pro features, merged into the catalogue the keys are typed against.
// The other languages are in ./messages/<locale>.json under the same keys.
export const cloudMessages = {
  pro: {
    databases: {
      database: 'Database',
      unavailable: 'This database is private or no longer exists.',
      empty: 'No rows yet',
      addRow: 'New row',
      deleteRow: 'Delete row',
      addColumn: 'Add column',
      columnName: 'Column name',
      options: 'One option per line',
      noOptions: 'No options yet',
      deleteColumn: 'Delete column',
      save: 'Save',
      name: 'Database name',
      menu: 'Database actions',
      makeHome: 'Make this its home page',
      delete: 'Delete database',
      deleteTitle: 'Delete this database?',
      deleteBody: 'Its rows are deleted for good. Pages showing it: {pages}.',
      cancel: 'Cancel',
      previous: 'Previous page',
      next: 'Next page',
      pageOf: 'Page {page} of {pages}',
      everyoneNote: 'Everyone with Docs access in this project can open this database.',
      share: 'Share publicly',
      shareConfirm: "Anyone with this page's link will see every row and column of this database.",
      create: 'Create',
      existing: 'Or use one the project has',
      types: {
        text: 'Text',
        number: 'Number',
        select: 'Drop-down',
        multi_select: 'Multi-select',
        date: 'Date',
        checkbox: 'Checkbox',
        url: 'Link',
        member: 'Member',
      },
    },
    workspaces: {
      title: 'New workspace',
      namePlaceholder: 'Workspace name',
      hint: 'You own the workspace. Add its teams once it is created.',
      submit: 'Create workspace',
    },
    dashboard: {
      runs: 'Runs',
      failed: 'Failed',
      logged: 'Logged',
      issues: 'Issues',
      noRuns: 'No agent ran in this period.',
      noSchedules: 'No schedules yet.',
      noTime: 'No time logged in this period.',
      noActivity: 'No activity in this period.',
      paused: 'Paused',
      events: '{count, plural, one {# change} other {# changes}}',
      projectCount: '{count, plural, one {# project} other {# projects}}',
    },
    emailDomains: {
      saved: 'Email domains saved',
      invalid: 'Enter domains like example.com, separated by commas.',
    },
    auditLog: {
      searchPlaceholder: 'Search by person, action, place or address',
      period: 'Period',
      periods: {
        '1': 'Last 24 hours',
        '7': 'Last 7 days',
        '30': 'Last 30 days',
        '90': 'Last 90 days',
        all: 'All time',
      },
      export: 'Export CSV',
      exportFailed: 'The audit log could not be exported.',
      instance: 'Instance',
      emptyTitle: 'No events',
      emptyHint: 'Changes and sign-ins appear here as they happen.',
      emptyFiltered: 'Nothing matches this search in the period.',
      verbs: {
        POST: 'Created',
        PUT: 'Set',
        PATCH: 'Updated',
        DELETE: 'Deleted',
        other: 'Changed',
        sign_in: 'Signed in',
      },
      via: {
        web: 'Web',
        api_key: 'API key',
        mcp: 'MCP',
      },
    },
  },
};

export async function loadCloudMessages(locale: Locale): Promise<MessageTree> {
  return (await import(`./messages/${locale}.json`)).default;
}
