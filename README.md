# Vacancy Tracker

A job application tracker: a kanban board and a list of applications, status history, companies, sources and a dashboard that shows where the search stalls. It is also an MCP server, so an AI assistant can keep the tracker up to date right from a chat.

| Resource   | Where                                                                     |
| ---------- | ------------------------------------------------------------------------- |
| Site       | https://vacancy-tracker.online                                            |
| App        | https://app.vacancy-tracker.online                                        |
| API docs   | https://app.vacancy-tracker.online/api/docs                               |
| MCP server | `https://app.vacancy-tracker.online/api/mcp` — [how to connect](#connect) |

## Features

- **Kanban board and list.** Five statuses from Found to Offer and Rejected. Drag a card to move an application, or search the list by job title, company, statuses and dates.
- **Status history.** Every change of status is kept with its time, comment and author.
- **Dashboard.** The funnel (added, sent, interviews, offers), the share of interviews by source and weekly activity for any period.
- **Email.** Confirmation and password reset codes, and a notification when an AI assistant adds an application or changes its status.
- **API tokens and MCP.** Personal tokens for scripts, a REST API documented with OpenAPI and an MCP server for AI assistants.

## Stack

- **Frontend:** Angular 22, NgRx (Store and SignalStore), Angular Material, signal forms
- **Backend:** NestJS 12, Prisma 7, PostgreSQL 18, Redis 8, Apache Kafka 4, Swagger (OpenAPI)
- **Email:** a separate NestJS service that reads Kafka and sends mail through Resend
- **AI:** MCP server on `@nestjs/mcp` with Zod schemas, Streamable HTTP
- **Tooling:** Nx monorepo, TypeScript, Jest, Vitest, ESLint, Prettier
- **Infrastructure:** Docker Compose, nginx, Let's Encrypt, GitLab CI/CD

## Architecture

```mermaid
flowchart LR
  browser["Browser<br/>Angular SPA"] --> nginx
  assistant["AI assistant<br/>MCP client"] --> nginx
  nginx["nginx<br/>TLS, static files"] --> api["API<br/>NestJS, Prisma"]
  api --> postgres[("PostgreSQL<br/>data, outbox table")]
  api --> redis[("Redis<br/>cache, rate limits")]
  api -- "outbox relay" --> kafka[["Kafka<br/>application-events"]]
  kafka --> notifications["Notifications<br/>NestJS consumer"]
  notifications --> redis
  notifications --> resend["Resend<br/>email delivery"]
```

One Nx monorepo:

| Path                 | Description                                                          |
| -------------------- | -------------------------------------------------------------------- |
| `apps/web`           | Angular client                                                       |
| `apps/api`           | NestJS API: REST, MCP server, outbox relay                           |
| `apps/notifications` | NestJS service without HTTP: reads events from Kafka and sends email |
| `apps/landing`       | Static landing page, plain HTML and CSS without a build step         |
| `libs/core`          | Types, enums and constants of the contract, shared by all three apps |

### Events: transactional outbox

The API never writes to Kafka inside a request. An event is saved to the `outbox_events` table in the same database transaction as the change itself, so the two cannot diverge. A relay inside the API then moves the events to Kafka:

- Once a second it takes up to 100 unsent events, oldest first, sends them to the topic `application-events` and marks them as sent.
- It runs under a PostgreSQL advisory lock, so several instances of the API do not publish the same batch.
- The message key is the application (or the user for account events), so all events of one application go to one partition and keep their order.
- Delivery is at least once: if the API stops between sending and marking, the batch is sent again.

### Notifications: idempotent consumer

Because an event can arrive twice, the notifications service protects itself:

- It remembers the id of every processed event in Redis for seven days and skips the ones it has already seen.
- The same id is passed to Resend as the idempotency key of the email.
- If Resend rejects an email, the original message with the reason goes to the dead letter topic `application-events.notifications.dead-letter`. A temporary failure throws instead, and Kafka delivers the message again after a growing pause. After ten failed attempts the message goes to the dead letter topic too, so one email cannot hold the queue forever. Every message moved there is reported to GlitchTip with the id of the event and the reason, without the address and the answer of the provider.

Without `RESEND_API_KEY` the service prints the email to its log instead of sending it. That is how confirmation codes are read in local development.

### Health

`GET /api/health` answers 200 while every part works and 503 with the failed part otherwise:

```json
{
  "status": "error",
  "database": "ok",
  "outbox": "ok",
  "services": [{ "name": "notifications", "heartbeat": "error" }]
}
```

- `database`: the database responds.
- `outbox`: no event has been waiting for Kafka for more than five minutes.
- `services`: one entry per background service from `SERVICE_CODES` in `libs/core`. A service writes the mark `services:<name>:heartbeat` to Redis every 30 seconds while it is connected to Kafka and no message is being retried. The API only reads the marks, so a new service is one more code in the list.

The endpoint is made for an outside uptime monitor, see [Deployment](#deployment).

### Redis

- **Dashboard cache.** The answer is cached per user and per set of filters. The key contains a version of the user's data. Any change to applications increments the version, so old entries are never read again. The key also contains the build id, so a new release does not read the cache of the previous one.
- **Rate limits.** Counters per IP address and per email, see below.
- **Processed events** of the notifications service.

### Sign-in and accounts

- **Tokens.** A short-lived access JWT (15 minutes) is kept in memory of the page. A refresh token (30 days) lives in an `httpOnly`, `SameSite=Strict` cookie, is rotated on every use and is stored only as a hash.
- **Passwords** are hashed with argon2. Changing or resetting a password signs out the other devices.
- **Codes.** Email confirmation and password reset use a six-digit code from an email. A code lives 15 minutes and allows five attempts. A new email can be requested once in two minutes.
- **Rate limits.** Sign-in, registration, password change and reset, and email confirmation are limited per IP address and per email with one of three presets: 20 requests in 10 minutes, 10 in an hour or 5 in an hour.

## API docs

Interactive documentation of the REST API: https://app.vacancy-tracker.online/api/docs. The OpenAPI document itself is at `/api/docs/openapi.json`.

To call the protected routes, press **Authorize** and paste an access token from `POST /api/auth/login` or a personal API token.

## AI assistant (MCP)

The API is also an [MCP](https://modelcontextprotocol.io) server. An assistant that supports MCP, Claude for example, can find, add and update applications without opening the site: “Add this vacancy and mark it as applied”.

### Connect

1. Open **API tokens** in the app, create a token and copy it. It is shown only once.
2. In the settings of the assistant, add a custom connector (an MCP server) with the address `https://app.vacancy-tracker.online/api/mcp`.
3. As the sign-in method, choose an API key sent as a Bearer token, and paste the token.

Any other client works the same way: Streamable HTTP at that address with the header `Authorization: Bearer <token>`.

### Tools

| Tool                      | Description                                                                |
| ------------------------- | -------------------------------------------------------------------------- |
| `searchCompanies`         | Finds companies by a part of the name                                      |
| `createCompany`           | Adds a company                                                             |
| `searchApplications`      | Finds applications by job title, company, statuses and dates, page by page |
| `createApplication`       | Adds an application                                                        |
| `getApplication`          | Returns an application with its status history                             |
| `updateApplication`       | Changes the data of an application                                         |
| `changeApplicationStatus` | Moves an application to another status and adds a record to its history    |
| `deleteApplication`       | Deletes an application                                                     |

### How it is built

- **Same rules as the site.** The tools call the same services as the REST controllers, and the tools that change data validate their input with the same classes, so an assistant cannot save anything the forms would reject.
- **One guard for both.** A request to `/api/mcp` passes the same guard as the rest of the API. It accepts a personal API token, and a token sees only the data of its owner.
- **Only a hash of a token is stored.** The database keeps a SHA-256 hash, and the token itself is shown once, right after it is created. Tokens are managed only from a signed-in session, so a token cannot create or delete tokens.
- **Every change has an author.** The application and each record of its status history remember who made the change, the user or a token with its name. The application page shows it as `via API token "Claude"`.
- **The owner is told.** When a token adds an application or changes its status, the owner gets an email, if notifications are turned on in the profile.

## Local development

Requirements: Node 24, Docker.

```bash
npm ci
cp .env.example .env
npm run start:db
npm run db:migrate:dev
npm run db:fill-initial-data
npm run start:all
```

`start:db` starts PostgreSQL, Redis and Kafka in Docker. `start:all` starts the API, the notifications service and the web app.

The web app runs on http://localhost:4203 and proxies `/api` to the API on port 3000.

The API docs are at http://localhost:3000/api/docs.

Leave `RESEND_API_KEY` empty: emails with codes are then printed to the log of the notifications service.

Leave `GLITCHTIP_API` and `GLITCHTIP_NOTIFICATIONS` empty too: errors are then not reported anywhere.

The MCP server is at http://localhost:3000/api/mcp. Assistants that run in the cloud cannot reach `localhost`, so use a client that runs on your machine, for example Claude Code:

```bash
claude mcp add --transport http vacancy-tracker http://localhost:3000/api/mcp --header "Authorization: Bearer <token>"
```

Run all checks the same way CI does:

```bash
npm run check
```

## Deployment

### How it works

The app runs on a single Ubuntu 24.04 VPS with Docker Compose. Images are built in GitLab CI and stored in the project's GitLab Container Registry, so nothing is compiled on the server.

| Service         | Image                | Role                                                                  |
| --------------- | -------------------- | --------------------------------------------------------------------- |
| `postgres`      | `postgres:18-alpine` | Database, not reachable from outside                                  |
| `redis`         | `redis:8-alpine`     | Cache, rate limits, processed events. In memory only, 64 MB limit     |
| `kafka`         | `apache/kafka:4.4.0` | One broker in KRaft mode, topics are created by the applications      |
| `migrate`       | `api`                | Applies Prisma migrations and initial data, then exits                |
| `api`           | `api`                | NestJS application, starts only after `migrate` succeeds              |
| `notifications` | `notifications`      | Reads Kafka and sends email, starts after Kafka and Redis are healthy |
| `web`           | `web`                | nginx: landing page, Angular build, proxy for `/api`, TLS             |

Only nginx publishes ports (80 and 443). It serves three names with one certificate:

- `vacancy-tracker.online` — the landing page. Any other path is redirected to the app.
- `www.vacancy-tracker.online` — redirects to the name without `www`.
- `app.vacancy-tracker.online` — the Angular app and the proxy for `/api`.

TLS certificates are issued by Let's Encrypt on the host and mounted into the container read-only. nginx prefers the hybrid post-quantum key exchange `X25519MLKEM768`.

### Pipeline

The pipeline runs only on `main`. It runs lint, tests and builds, plus `npm audit` as a job that is allowed to fail, and then two more stages:

1. `build-images` builds `apps/api/Dockerfile`, `apps/web/Dockerfile` and `apps/notifications/Dockerfile` and pushes the three images to the registry.
2. `deploy` copies `docker-compose.prod.yml` to the server as `compose.yml` and runs `docker compose pull && docker compose up -d` over SSH.

Files involved: `.gitlab-ci.yml`, `docker-compose.prod.yml`, the three Dockerfiles, `apps/web/nginx.conf`, `.dockerignore`.

### CI/CD variables

Set in GitLab under Settings → CI/CD → Variables, all protected.

| Key                    | Type     | Value                                                                |
| ---------------------- | -------- | -------------------------------------------------------------------- |
| `SSH_PRIVATE_KEY`      | Variable | Base64 of the deploy private key, one line, no passphrase on the key |
| `SSH_KNOWN_HOSTS`      | File     | Host keys of the server                                              |
| `GLITCHTIP_AUTH_TOKEN` | Variable | GlitchTip auth token with the `project:releases` scope, masked       |

Encode the key on Windows:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$env:USERPROFILE\.ssh\vt_deploy")) | Set-Clipboard
```

Get the host keys from the local `known_hosts`:

```powershell
ssh-keygen -F <server-ip> | Where-Object { $_ -notmatch '^#' } | Set-Clipboard
```

### Runner

The pipeline uses a self-hosted GitLab Runner with the Docker executor. Building images needs access to the Docker daemon, so the runner's `config.toml` mounts the socket:

```toml
volumes = ["/cache", "/var/run/docker.sock:/var/run/docker.sock"]
```

### First-time server setup

Point the `A` records of the domain (`@`, `www` and `app`) to the server, then as root:

```bash
apt update && apt upgrade -y
curl -fsSL https://get.docker.com | sh

ufw allow OpenSSH
ufw allow 80
ufw allow 443
ufw --force enable

fallocate -l 1G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

Issue the certificate while port 80 is still free:

```bash
apt install -y certbot
mkdir -p /var/www/certbot
certbot certonly --standalone -d vacancy-tracker.online -d www.vacancy-tracker.online -d app.vacancy-tracker.online
```

Create the project folder with generated secrets:

```bash
mkdir -p /opt/vacancy-tracker && cd /opt/vacancy-tracker
PG_PASSWORD=$(openssl rand -hex 24)
cat > .env <<EOF
POSTGRES_USER=vacancy_tracker
POSTGRES_PASSWORD=$PG_PASSWORD
POSTGRES_DB=vacancy_tracker
DATABASE_URL=postgresql://vacancy_tracker:$PG_PASSWORD@postgres:5432/vacancy_tracker
JWT_SECRET=$(openssl rand -hex 32)
REDIS_URL=redis://redis:6379
APP_URL=https://app.vacancy-tracker.online
MAIL_FROM=
RESEND_API_KEY=
GLITCHTIP_API=
GLITCHTIP_NOTIFICATIONS=
EOF
chmod 600 .env
```

Email goes through [Resend](https://resend.com). Add the domain there, put the DNS records it shows into the DNS zone and wait until the domain is verified. Then open `.env` and fill in `MAIL_FROM` with a sender address on that domain and `RESEND_API_KEY` with a key that can only send. The address of Kafka is set in the Compose file itself.

Unexpected errors are reported to [GlitchTip](https://glitchtip.com). Create a project for the API and one for the notifications service and put their DSN into `GLITCHTIP_API` and `GLITCHTIP_NOTIFICATIONS`. The DSN of the web app is public and lives in `apps/web/src/environment/environment.prod.ts`. Request bodies, cookies, tokens and client addresses are not sent.

Every error carries the short commit hash of the build as its release. The web image uploads its source maps to GlitchTip under that release during the build and then removes them, so they are not served. The organization and project slugs are in `apps/web/Dockerfile`.

To get an email about every dead letter, create an alert with the condition of one event in one minute in the notifications project. To get an email when a part stops, create an alert with the uptime condition in the API project and an uptime monitor of the GET type for `https://<app-domain>/api/health` with the expected status 200. On the free plan ten checks count as one event, so an interval of 1800 seconds takes about 150 events a month.

Create the user the pipeline connects as, and let it pull from the registry with a deploy token that has the `read_registry` scope:

```bash
adduser --disabled-password --gecos "" deploy
usermod -aG docker deploy
chown -R deploy:deploy /opt/vacancy-tracker
mkdir -p /home/deploy/.ssh && chmod 700 /home/deploy/.ssh
su - deploy -c "docker login registry.gitlab.com -u <deploy-token-username>"
```

Put the public part of the deploy key into `/home/deploy/.ssh/authorized_keys`, owned by `deploy` with mode `600`.

After the first successful pipeline, switch certificate renewal to the webroot served by nginx:

```bash
certbot reconfigure --cert-name vacancy-tracker.online --webroot -w /var/www/certbot --deploy-hook "docker compose -f /opt/vacancy-tracker/compose.yml exec -T web nginx -s reload"
```

### Moving to another machine

Nothing needed for deployment lives on the developer's machine except two things:

- **Personal SSH key.** Create a new one and add its public part to `/root/.ssh/authorized_keys` on the server.
- **GitLab Runner.** Register a new runner for the project and add the Docker socket volume shown above.

The deploy key, the secrets in `.env` and the images stay where they are: in GitLab and on the server.

### Useful commands on the server

```bash
cd /opt/vacancy-tracker
docker compose ps -a
docker compose logs -f api
docker compose logs -f notifications
docker compose logs migrate
certbot renew --dry-run
```

The most frequent ones are also in `package.json` as `npm run server:*` and run over SSH from the developer's machine: `server:ps`, `server:stats`, `server:logs:api`, `server:logs:notifications`, `server:psql`, `server:kafka:dead-letters`.
