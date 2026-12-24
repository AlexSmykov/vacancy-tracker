FROM node:24-slim AS build
WORKDIR /app
ENV HUSKY=0 NX_DAEMON=false
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npx prisma generate
RUN npx nx build api

FROM node:24-slim AS api
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/dist/apps/api/package.json /app/dist/apps/api/package-lock.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist/apps/api ./
COPY prisma.config.ts ./
COPY apps/api/prisma ./apps/api/prisma
USER node
EXPOSE 3000
ARG BUILD_ID=local
ENV BUILD_ID=$BUILD_ID
CMD ["node", "--enable-source-maps", "main.js"]
