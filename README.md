# ai-build-with-agents-frontend

[![Security Rating](https://sonarcloud.io/api/project_badges/measure?project=DEFRA_ai-build-with-agents-frontend&metric=security_rating)](https://sonarcloud.io/summary/new_code?id=DEFRA_ai-build-with-agents-frontend)
[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=DEFRA_ai-build-with-agents-frontend&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=DEFRA_ai-build-with-agents-frontend)
[![Coverage](https://sonarcloud.io/api/project_badges/measure?project=DEFRA_ai-build-with-agents-frontend&metric=coverage)](https://sonarcloud.io/summary/new_code?id=DEFRA_ai-build-with-agents-frontend)

Build with Agents is an internal Defra demo of a squad of AI agents taking a problem from a brief to a working prototype, with a person deciding at every stage. It runs on the Core Delivery Platform from the CDP Node.js frontend template.

The demo is scripted. The agents' work was written in advance and no AI models are called, so it needs no secrets, makes no outside requests and stores nothing.

It has three pages:

- `/` explains the idea, with a short recording of a mission.
- `/mission` runs the scripted mission: agents hand work to each other, the platform gateway checks every call, and a person approves each gate. Its views include the team room, artefacts, the prototype, the trace, the tamper-evident audit record and replay, cost, controls and the register.
- `/workbench` is a tour of the agent workbench: improve an agent's instructions, test them, publish a new version and ask for more autonomy.

The mission page and the workbench need JavaScript; without it they show the scripted mission and the agent's tests as plain content. This is a recorded exception to progressive enhancement.

To run it locally:

```bash
nvm use
npm ci
SESSION_CACHE_ENGINE=memory npm run dev
```

Then open http://localhost:3000. `npm test` runs the unit tests with coverage, and `npm run lint` runs ESLint and Stylelint.

Where things are: routes in `src/server/routes/`, the mission in `src/client/javascripts/mission/`, the workbench in `src/client/javascripts/workbench/`, and their data in each folder's `data.js`. Logic modules never touch the page; views are functions that return escaped HTML; `page.js` in each folder handles events and redraws.

The rest of this README is the template's guidance.

- [Requirements](#requirements)
  - [Node.js](#nodejs)
- [Server-side Caching](#server-side-caching)
- [Redis](#redis)
- [Local Development](#local-development)
  - [Setup](#setup)
  - [Development](#development)
  - [Production](#production)
  - [Npm scripts](#npm-scripts)
  - [Update dependencies](#update-dependencies)
  - [Formatting](#formatting)
    - [Windows prettier issue](#windows-prettier-issue)
- [Docker](#docker)
  - [Development image](#development-image)
  - [Production image](#production-image)
  - [Docker Compose](#docker-compose)
  - [Dependabot](#dependabot)
  - [SonarCloud](#sonarcloud)
- [Licence](#licence)
  - [About the licence](#about-the-licence)

## Requirements

### Node.js

Please install Node Version Manager [nvm](https://github.com/creationix/nvm)

To use the correct version of Node.js for this application, via nvm:

```bash
cd ai-build-with-agents-frontend
nvm use
```

## Server-side Caching

We use Catbox for server-side caching. By default the service will use CatboxRedis when deployed and CatboxMemory for
local development.
You can override the default behaviour by setting the `SESSION_CACHE_ENGINE` environment variable to either `redis` or
`memory`.

Please note: CatboxMemory (`memory`) is _not_ suitable for production use! The cache will not be shared between each
instance of the service and it will not persist between restarts.

## Redis

Redis is an in-memory key-value store. Every instance of a service has access to the same Redis key-value store similar
to how services might have a database (or MongoDB). All frontend services are given access to a namespaced prefixed that
matches the service name. e.g. `my-service` will have access to everything in Redis that is prefixed with `my-service`.

If your service does not require a session cache to be shared between instances or if you don't require Redis, you can
disable setting `SESSION_CACHE_ENGINE=false` or changing the default value in `src/config/index.js`.

## Proxy

We are using forward-proxy which is set up by default. Services are automatically configured with the proxy environment variables when deployed.

Node.js 24 uses these variables to route outbound HTTP(S) requests through the proxy:

NODE_USE_ENV_PROXY=1
HTTPS_PROXY=...
NO_PROXY=...

No additional proxy configuration is required in the service.

## Local Development

### Setup

Install application dependencies:

```bash
npm install
```

### Git hooks

Install git hooks (optional)

```bash
npm run git:hooks
```

### Development

To run the application in `development` mode run:

```bash
npm run dev
```

### Production

To mimic the application running in `production` mode locally run:

```bash
npm start
```

### Npm scripts

All available Npm scripts can be seen in [package.json](./package.json)
To view them in your command line run:

```bash
npm run
```

### Update dependencies

To update dependencies use [npm-check-updates](https://github.com/raineorshine/npm-check-updates):

> The following script is a good start. Check out all the options on
> the [npm-check-updates](https://github.com/raineorshine/npm-check-updates)

```bash
ncu --interactive --format group
```

### Formatting

#### Windows prettier issue

If you are having issues with formatting of line breaks on Windows update your global git config by running:

```bash
git config --global core.autocrlf false
```

## Docker

### Development image

> [!TIP]
> For Apple Silicon users, you may need to add `--platform linux/amd64` to the `docker run` command to ensure
> compatibility fEx: `docker build --platform=linux/arm64 --no-cache --tag ai-build-with-agents-frontend`

Build:

```bash
docker build --target development --no-cache --tag ai-build-with-agents-frontend:development .
```

Run:

```bash
docker run -p 3000:3000 ai-build-with-agents-frontend:development
```

### Production image

Build:

```bash
docker build --no-cache --tag ai-build-with-agents-frontend .
```

Run:

```bash
docker run -p 3000:3000 ai-build-with-agents-frontend
```

### Docker Compose

A local environment with:

- Floci (replacing Localstack) for AWS services (S3, SQS)
- Redis
- MongoDB
- This service.
- A commented out backend example.

```bash
docker compose up --build -d
```

### Dependabot

We have added an example dependabot configuration file to the repository. You can enable it by renaming
the [.github/example.dependabot.yml](.github/example.dependabot.yml) to `.github/dependabot.yml`

### SonarCloud

Instructions for setting up SonarCloud can be found in [sonar-project.properties](./sonar-project.properties).

## Licence

THIS INFORMATION IS LICENSED UNDER THE CONDITIONS OF THE OPEN GOVERNMENT LICENCE found at:

<http://www.nationalarchives.gov.uk/doc/open-government-licence/version/3>

The following attribution statement MUST be cited in your products and applications when using this information.

> Contains public sector information licensed under the Open Government license v3

### About the licence

The Open Government Licence (OGL) was developed by the Controller of Her Majesty's Stationery Office (HMSO) to enable
information providers in the public sector to license the use and re-use of their information under a common open
licence.

It is designed to encourage use and re-use of information freely and flexibly, with only a few conditions.
