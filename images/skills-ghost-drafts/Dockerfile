FROM node:26.13.1-alpine3.24
ARG IMAGE_VERSION=0.0.0
LABEL org.opencontainers.image.title="skills-ghost-drafts" \
      org.opencontainers.image.description="Skills Content Lab: Ghost MCP server (read posts, create drafts only)" \
      org.opencontainers.image.version=$IMAGE_VERSION
ENV NODE_ENV=production IMAGE_VERSION=$IMAGE_VERSION
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY src ./src
USER node
ENTRYPOINT ["node","src/stdio.js"]
