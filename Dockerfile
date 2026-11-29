# Multi-stage build para frontend
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
# nginx listens on 80 (docker-compose maps 8051:80); EXPOSE documents that port.
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
