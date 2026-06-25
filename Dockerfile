# syntax=docker/dockerfile:1

# ── Stage 1: build the static SPA ───────────────────────────────────────────
FROM node:24-alpine AS build
WORKDIR /app

# Install dependencies first (better layer caching: only re-runs when the
# lockfile or package.json changes). --no-audit/--no-fund keep the install
# lean and avoid extra network chatter during the build.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund --verbose

# Build the production bundle into /app/dist.
COPY . .
RUN npm run build

# ── Stage 2: serve the static assets with nginx ─────────────────────────────
FROM nginx:1.27-alpine AS runtime

# SPA-aware nginx config (gzip + history-API fallback to index.html).
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Ship only the built assets — no Node, no source, no node_modules.
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

# Basic container healthcheck against the served page.
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --quiet --spider http://localhost/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
