import * as Sentry from '@sentry/node';

const dsn = process.env.GLITCHTIP_API;

if (dsn) {
  Sentry.init({
    dsn,
    release: process.env.BUILD_ID,
    integrations: [
      Sentry.httpIntegration({ maxRequestBodySize: 'none' }),
      Sentry.requestDataIntegration({ include: { ip: false } }),
      Sentry.onUnhandledRejectionIntegration({ mode: 'strict' }),
    ],
  });
}
