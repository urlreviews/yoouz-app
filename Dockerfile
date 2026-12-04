FROM node:22-alpine AS builder

WORKDIR /app

# Configure npm with robust retry settings for CI / Docker builds
RUN npm config set fetch-retries 5 && \
    npm config set fetch-retry-mintimeout 20000 && \
    npm config set fetch-retry-maxtimeout 120000

 COPY package*.json ./
RUN npm install --no-audit --no-fund || npm ci --no-audit --no-fund

 COPY . .
RUN mkdir -p /app/uploads /app/public /app/dist
RUN npm run build
RUN rm -rf /app/dist/*.map /app/dist/assets/*.map /app/public/assets/aistudio /app/dist/assets/aistudio

# Remove development dependencies to keep production image lean and fast
RUN npm prune --production

 FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV VIPS_CONCURRENCY=1
ENV MALLOC_ARENA_MAX=2
ENV NODE_OPTIONS="--max-old-space-size=384"

COPY package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/public ./public
COPY --from=builder /app/uploads ./uploads

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "dist/server.cjs"]
