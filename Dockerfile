FROM node:22-bookworm-slim AS compilation
WORKDIR /srv/alhashim
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --include=dev --no-audit --no-fund
COPY . .
# Les routes sont dynamiques : la compilation n'ouvre aucune base. Cette URL
# sans mot de passe est limitée à cette commande, jamais à l'image finale.
RUN DATABASE_URL=postgresql://localhost/alhashim npm run build

FROM node:22-bookworm-slim AS runtime
WORKDIR /srv/alhashim
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000
COPY --from=compilation --chown=node:node /srv/alhashim/package.json ./
COPY --from=compilation --chown=node:node /srv/alhashim/node_modules ./node_modules
COPY --from=compilation --chown=node:node /srv/alhashim/.next ./.next
COPY --from=compilation --chown=node:node /srv/alhashim/public ./public
USER node
EXPOSE 3000
CMD ["node", "node_modules/next/dist/bin/next", "start", "--hostname", "0.0.0.0"]
