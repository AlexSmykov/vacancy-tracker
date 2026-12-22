# Vacancy Tracker

A job application tracker: a list and a kanban board of applications, status history, companies and sources. It is also an MCP server, so an AI assistant can keep the tracker up to date right from a chat.

| What       | Where                                                                     |
| ---------- | ------------------------------------------------------------------------- |
| Site       | https://vacancy-tracker.online                                            |
| App        | https://app.vacancy-tracker.online                                        |
| API docs   | https://app.vacancy-tracker.online/api/docs                               |
| MCP server | `https://app.vacancy-tracker.online/api/mcp` — [how to connect](#connect) |

## Stack

- **Frontend:** Angular 22, NgRx, Angular Material, signal forms
- **Backend:** NestJS 12, Prisma 7, PostgreSQL 18, JWT with refresh tokens, personal API tokens, Swagger (OpenAPI)
- **AI:** MCP server on `@nestjs/mcp` with Zod schemas, Streamable HTTP
- **Tooling:** Nx monorepo, Jest, Vitest, ESLint, Prettier
- **Infrastructure:** Docker, nginx, Let's Encrypt, GitLab CI/CD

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

| Tool                      | What it does                                                               |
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

The web app runs on http://localhost:4203 and proxies `/api` to the API on port 3000.

The API docs are at http://localhost:3000/api/docs.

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

| Service    | Image                | Role                                                         |
| ---------- | -------------------- | ------------------------------------------------------------ |
| `postgres` | `postgres:18-alpine` | Database, not reachable from outside                         |
| `migrate`  | `api`                | Applies Prisma migrations and initial data, then exits       |
| `api`      | `api`                | NestJS application, starts only after `migrate` succeeds     |
| `web`      | `web`                | nginx: serves the Angular build, proxies `/api`, handles TLS |

Only nginx publishes ports (80 and 443). TLS certificates are issued by Let's Encrypt on the host and mounted into the container read-only. nginx prefers the hybrid post-quantum key exchange `X25519MLKEM768`.

### Pipeline

Every push runs lint, tests and builds. On `main` two more stages follow:

1. `build-images` builds `apps/api/Dockerfile` and `apps/web/Dockerfile` and pushes both images to the registry.
2. `deploy` copies `docker-compose.prod.yml` to the server and runs `docker compose pull && docker compose up -d` over SSH.

Files involved: `.gitlab-ci.yml`, `docker-compose.prod.yml`, `apps/api/Dockerfile`, `apps/web/Dockerfile`, `apps/web/nginx.conf`, `.dockerignore`.

### CI/CD variables

Set in GitLab under Settings → CI/CD → Variables, both protected.

| Key               | Type     | Value                                                                |
| ----------------- | -------- | -------------------------------------------------------------------- |
| `SSH_PRIVATE_KEY` | Variable | Base64 of the deploy private key, one line, no passphrase on the key |
| `SSH_KNOWN_HOSTS` | File     | Host keys of the server                                              |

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
EOF
chmod 600 .env
```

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
docker compose logs migrate
certbot renew --dry-run
```
