# syntax=docker/dockerfile:1.7
#
# skadoosh play: the game gallery and its leaderboard, served by a small Node server (no
# dependencies) with SQLite. Keep the leaderboard by mounting a volume at /data.
# Build from the repository root:  docker build -f apps/play/Dockerfile -t skadoosh-play .

# The build stage runs on the builder's own platform: its output is static files, so a multi-arch
# image needs no emulation.
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /app
ENV CI=1
RUN corepack enable

# Every workspace manifest is copied so the frozen lockfile matches; only the play app and the
# packages it uses are installed.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY apps/web/package.json                     apps/web/package.json
COPY apps/mobile/package.json                  apps/mobile/package.json
COPY apps/play/package.json                    apps/play/package.json
COPY packages/api/package.json                 packages/api/package.json
COPY packages/auth/package.json                packages/auth/package.json
COPY packages/contracts/package.json           packages/contracts/package.json
COPY packages/db/package.json                  packages/db/package.json
COPY packages/frames/package.json              packages/frames/package.json
COPY packages/i18n/package.json                packages/i18n/package.json
COPY packages/nova/package.json                packages/nova/package.json
COPY packages/pulsar/package.json              packages/pulsar/package.json
COPY packages/orbit/package.json               packages/orbit/package.json
COPY packages/constellation/package.json       packages/constellation/package.json
COPY packages/wormhole/package.json            packages/wormhole/package.json
COPY packages/sound/package.json               packages/sound/package.json
COPY packages/brain/package.json               packages/brain/package.json
COPY packages/moonbase/package.json            packages/moonbase/package.json
COPY packages/play-core/package.json           packages/play-core/package.json
COPY packages/typescript-config/package.json   packages/typescript-config/package.json
COPY packages/ui/package.json                  packages/ui/package.json
RUN --mount=type=cache,id=skadoosh-play-pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --ignore-scripts --filter "@skaddosh/play..."

COPY packages/typescript-config packages/typescript-config
COPY packages/frames packages/frames
COPY packages/nova packages/nova
COPY packages/pulsar packages/pulsar
COPY packages/orbit packages/orbit
COPY packages/constellation packages/constellation
COPY packages/wormhole packages/wormhole
COPY packages/sound packages/sound
COPY packages/brain packages/brain
COPY packages/moonbase packages/moonbase
COPY packages/play-core packages/play-core
COPY apps/play apps/play
RUN pnpm --filter @skaddosh/frames test \
    && pnpm --filter @skaddosh/nova test \
    && pnpm --filter @skaddosh/pulsar test \
    && pnpm --filter @skaddosh/orbit test \
    && pnpm --filter @skaddosh/constellation test \
    && pnpm --filter @skaddosh/wormhole test \
    && pnpm --filter @skaddosh/sound test \
    && pnpm --filter @skaddosh/brain test \
    && pnpm --filter @skaddosh/moonbase test \
    && cd apps/play && node --test server/*.test.mjs && cd ../.. \
    && pnpm --filter @skaddosh/play build

FROM node:24-alpine AS runner

LABEL org.opencontainers.image.title="skadoosh-play" \
      org.opencontainers.image.source="https://github.com/usmhic/skadoosh" \
      org.opencontainers.image.description="skadoosh play: small games with a guest leaderboard" \
      org.opencontainers.image.authors="usmhic" \
      org.opencontainers.image.licenses="MIT"

WORKDIR /app
# The server is plain JavaScript with no packages to install: just it and the built app.
COPY apps/play/server/server.mjs apps/play/server/countries.json server/
COPY --from=build /app/apps/play/dist dist
# /data holds the SQLite file. A named volume mounted here starts owned by the node user.
RUN mkdir -p /data && chown node:node /data
VOLUME /data
USER node
ENV NODE_ENV=production NODE_NO_WARNINGS=1

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
CMD ["node", "server/server.mjs"]
