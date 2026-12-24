FROM node:24-slim AS build
WORKDIR /app
ENV HUSKY=0 NX_DAEMON=false
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG BUILD_ID=local
RUN npx nx build web --define.BUILD_ID="\"'$BUILD_ID'\""
RUN --mount=type=secret,id=glitchtip_token \
    if [ -s /run/secrets/glitchtip_token ]; then \
      SENTRY_AUTH_TOKEN="$(cat /run/secrets/glitchtip_token)" npx glitchtip-cli sourcemaps upload \
        --url https://app.glitchtip.com --org vacancy-tracker --project frontend \
        --release "$BUILD_ID" dist/apps/web/browser \
        || echo "Source maps upload failed"; \
    else \
      echo "No GlitchTip token, source maps upload skipped"; \
    fi
RUN find dist/apps/web/browser -name '*.map' -delete

FROM nginx:1.30-alpine AS web
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/apps/web/browser /usr/share/nginx/html
COPY apps/landing /usr/share/nginx/landing
