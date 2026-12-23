import * as Sentry from '@sentry/node';

const dsn = process.env.GLITCHTIP_NOTIFICATIONS;

if (dsn) {
  Sentry.init({
    dsn,
    integrations: [Sentry.onUnhandledRejectionIntegration({ mode: 'strict' })],
  });
}
