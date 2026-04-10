# Stage 1: build React app
FROM node:18-alpine AS builder
WORKDIR /app
COPY package.json ./
RUN npm install --silent
COPY public ./public
COPY src ./src
ENV REACT_APP_API_URL=http://localhost:8080
RUN npm run build

# Stage 2: serve with nginx
FROM nginx:alpine
COPY --from=builder /app/build /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]