import { Environment } from './environment.type';

declare const BUILD_ID: string;

export const ENVIRONMENT: Environment = {
  glitchTipDsn: 'https://b4cf74b0752e46abae25a8febc4faa6e@app.glitchtip.com/30921',
  release: BUILD_ID,
};
