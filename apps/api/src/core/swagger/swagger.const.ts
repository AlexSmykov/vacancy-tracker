export const API_TAGS = {
  auth: 'Auth',
  application: 'Application',
  company: 'Company',
  apiToken: 'API token',
  health: 'Health',
} as const;

export const API_TAG_DESCRIPTIONS: Record<keyof typeof API_TAGS, string> = {
  auth: 'Accounts and sessions',
  application: 'Job applications and their status history',
  company: 'Companies the applications belong to',
  apiToken: 'Personal tokens for scripts and AI assistants',
  health: 'Status of the service',
};
