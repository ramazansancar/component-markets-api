# syntax=docker/dockerfile:1

# Stages:
#   deps     every dependency, dev ones included
#   source   deps + sources; base for development (docker-compose.dev.yml)
#   check    typecheck, lint and format check, tests; the build fails if any fails
#            docker build --target check .
#   build    compiled output with production dependencies only
#   runtime  the image that runs (default target)

# --- deps -------------------------------------------------------------------
FROM node:24-alpine AS deps

WORKDIR /app

# Copy manifests first so the dependency layer is cached independently of src.
COPY package.json pnpm-lock.yaml ./
# pnpm is installed with npm, since Node 25+ no longer ships corepack, at the
# version package.json's packageManager field names: one place to bump it.
RUN npm install -g "$(node -p "require('./package.json').packageManager")" \
  && pnpm install --frozen-lockfile


# --- source -----------------------------------------------------------------
FROM deps AS source

COPY tsconfig.json tsconfig.test.json biome.json ./
# Turns the "@/" imports into relative ones after the build.
COPY scripts ./scripts
# Provider docs: the tests check every registered provider has one.
COPY docs/providers ./docs/providers
COPY docs/providers.md ./docs/providers.md
# The README lists every provider; a test checks it against the registry.
COPY README.md ./
COPY src ./src


# --- check ------------------------------------------------------------------
FROM source AS check

RUN pnpm typecheck
RUN pnpm lint
RUN pnpm providers:check
RUN pnpm test


# --- build ------------------------------------------------------------------
FROM source AS build

RUN pnpm build
# Drop dev dependencies so only runtime packages are copied forward.
RUN pnpm prune --prod


# --- runtime ----------------------------------------------------------------
FROM node:24-alpine AS runtime

ENV NODE_ENV=production
ENV RUNNING_IN_CONTAINER=true
# Reachable from outside the container; publish the port only where you mean to.
ENV HOST=0.0.0.0
ENV PORT=8792

WORKDIR /app

# node:alpine ships an unprivileged `node` user; run as it rather than root.
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json ./

USER node

EXPOSE 8792

# Aimed at the container's own hostname rather than 127.0.0.1 so the probe
# arrives on the container network address, which the access log drops for
# successful requests - a poll every 30 seconds stays out of `docker logs`.
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://'+require('os').hostname()+':'+(process.env.PORT||8792)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/main.js"]
