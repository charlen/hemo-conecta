# Multi-stage build para frontend
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
# nginx/default.conf is a template: the nginx:alpine entrypoint renders it with envsubst
# into /etc/nginx/conf.d/default.conf at start (Titan #857). Override HEMO_API_UPSTREAM
# with `-e HEMO_API_UPSTREAM=http://host:port` (no path) to point /api/ elsewhere.
ENV HEMO_API_UPSTREAM=http://192.168.0.15:8052
RUN rm -f /etc/nginx/conf.d/default.conf
COPY nginx/default.conf /etc/nginx/templates/default.conf.template
COPY --from=builder /app/dist /usr/share/nginx/html
# nginx listens on 80 (docker-compose maps 8051:80); EXPOSE documents that port.
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
