FROM node:22-bookworm-slim AS development

ENV NODE_ENV=development
ENV PORT=4000
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
RUN mkdir -p /app/storage/documents && chown -R node:node /app

USER node
EXPOSE 4000
CMD ["npm", "run", "dev"]

FROM node:22-bookworm-slim AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

FROM node:22-bookworm-slim AS runtime

ENV NODE_ENV=production
ENV PORT=4000
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build --chown=node:node /app/dist ./dist
RUN mkdir -p /app/storage/documents && chown -R node:node /app

USER node
EXPOSE 4000
CMD ["node", "dist/server.js"]
