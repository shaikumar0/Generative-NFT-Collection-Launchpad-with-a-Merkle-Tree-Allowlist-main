FROM node:20-alpine AS base
WORKDIR /app

FROM base AS contracts
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 8545
CMD ["npm", "run", "node"]

FROM base AS frontend
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm install
COPY frontend .
EXPOSE 3000
CMD ["npm", "run", "dev"]