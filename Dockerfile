FROM node:22-alpine

WORKDIR /app
COPY mcp-stdio-bridge.mjs ./

USER node

ENTRYPOINT ["node", "mcp-stdio-bridge.mjs"]
