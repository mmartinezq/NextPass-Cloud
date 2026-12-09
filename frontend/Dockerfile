# NEXTPASS - FRONTEND

# ETAPA 1: CONSTRUCCION DE REACT
FROM node:24-bookworm-slim AS build

WORKDIR /app

COPY package.json package-lock.json ./

RUN npm ci

COPY . .

ARG VITE_API_URL=/api

ENV VITE_API_URL=${VITE_API_URL}

RUN npm run build

# ETAPA 2: SERVIDOR NGINX
FROM nginx:stable

COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]