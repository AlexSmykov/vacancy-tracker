export const API_TAGS = {
  auth: 'Auth',
  account: 'Account',
  application: 'Application',
  company: 'Company',
  dashboard: 'Dashboard',
  apiToken: 'API token',
  health: 'Health',
} as const;

export const API_TAG_DESCRIPTIONS: Record<keyof typeof API_TAGS, string> = {
  auth: 'Accounts and sessions',
  account: 'Email confirmation and profile',
  application: 'Job applications and their status history',
  company: 'Companies the applications belong to',
  dashboard: 'Statistics of the job search',
  apiToken: 'Personal tokens for scripts and AI assistants',
  health: 'Status of the service',
};
