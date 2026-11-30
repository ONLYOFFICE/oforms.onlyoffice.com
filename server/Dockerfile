# The API service: one bundled file, no dependencies. Build context: the repo root,
# after `npm run build:server`.
FROM node:24-alpine
WORKDIR /app
COPY dist-server/index.js .
ENV PORT=30000
EXPOSE 30000
USER node
CMD ["node", "index.js"]
