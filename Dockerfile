# =============================================================================
# Dockerfile — Node.js Image Upload Server
# =============================================================================
# Multi-stage build for a lean production image.
# Uses Node 18 Alpine for a small footprint (~180 MB with sharp).
# =============================================================================

# --- Stage 1: Install dependencies ---
FROM node:18-alpine AS deps

WORKDIR /app

# Copy package files first (layer caching — only re-install if deps change)
COPY package.json package-lock.json* ./

# Install production dependencies only
# sharp requires some native build tools on Alpine
RUN apk add --no-cache --virtual .build-deps \
    python3 \
    make \
    g++ \
    && npm ci --only=production \
    && apk del .build-deps

# --- Stage 2: Production runtime ---
FROM node:18-alpine

WORKDIR /app

# Copy node_modules from the deps stage
COPY --from=deps /app/node_modules ./node_modules

# Copy application source code
COPY src/ ./src/
COPY package.json ./

# Don't run as root in production
RUN addgroup -g 1001 -S appgroup && \
    adduser -S appuser -u 1001 -G appgroup

USER appuser

# Expose the port (overridden by docker-compose per instance)
EXPOSE 3001

# Health check — verify the server is responding
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:${PORT:-3001}/health || exit 1

# Start the server
CMD ["node", "src/index.js"]
