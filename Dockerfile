FROM node:24-bookworm-slim
WORKDIR /srv
RUN npm install -g pnpm@12.4.2
COPY . .
RUN pnpm install --frozen-lockfile
ENV API_INTERNAL=http://api:4100
RUN pnpm --filter web build
ENV NODE_ENV=production
USER node
CMD ["pnpm","--filter","web","start"]
