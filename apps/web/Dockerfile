FROM node:24-slim AS build
WORKDIR /app
ENV HUSKY=0 NX_DAEMON=false
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx nx build web

FROM nginx:1.30-alpine AS web
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/apps/web/browser /usr/share/nginx/html
COPY apps/landing /usr/share/nginx/landing
