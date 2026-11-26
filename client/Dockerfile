# ── Stage 1: build ────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

# Install dependencies first (cached layer)
COPY package.json package-lock.json ./
RUN npm ci

# Copy source and build
COPY . .
RUN npm run build

# ── Stage 2: serve ────────────────────────────────────────────────────────────
FROM nginx:stable-alpine AS runtime

# Remove the default nginx page
RUN rm -rf /usr/share/nginx/html/*

# Copy Vite-compiled assets
COPY --from=builder /app/dist /usr/share/nginx/html

# Custom nginx config: proxy /api calls to the Django backend
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
