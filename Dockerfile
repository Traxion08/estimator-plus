# Build the Expo web export.
FROM node:20-alpine AS build
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
ARG EXPO_PUBLIC_SUPABASE_URL
ARG EXPO_PUBLIC_SUPABASE_ANON_KEY
ENV EXPO_PUBLIC_SUPABASE_URL=$EXPO_PUBLIC_SUPABASE_URL
ENV EXPO_PUBLIC_SUPABASE_ANON_KEY=$EXPO_PUBLIC_SUPABASE_ANON_KEY
ENV EXPO_NO_TELEMETRY=1
ENV CI=1
RUN npx expo export -p web && (cp -r public/* dist/ 2>/dev/null || true)

# Serve the static export with nginx + lightweight APK filename proxy.
FROM nginx:alpine
RUN apk add --no-cache nodejs
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY apk-proxy.mjs /apk-proxy.mjs

EXPOSE 80
CMD ["/bin/sh", "-c", "PORT=${PORT:-80}; sed -i \"s/listen 80;/listen ${PORT};/g\" /etc/nginx/conf.d/default.conf && node /apk-proxy.mjs & exec nginx -g 'daemon off;'"]
