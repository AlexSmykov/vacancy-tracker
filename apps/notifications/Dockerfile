FROM node:24-slim AS build
WORKDIR /app
ENV HUSKY=0 NX_DAEMON=false
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx nx build notifications

FROM node:24-slim AS notifications
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/dist/apps/notifications/package.json /app/dist/apps/notifications/package-lock.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist/apps/notifications ./
USER node
ARG BUILD_ID=local
ENV BUILD_ID=$BUILD_ID
CMD ["node", "--enable-source-maps", "main.js"]
