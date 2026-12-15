FROM node:22.22.2-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.mjs tsconfig.json ./
COPY src ./src
RUN npm run build

FROM node:22.22.2-alpine
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    DATA_FILE=/app/data-runtime/data.json
WORKDIR /app
COPY package.json ./
COPY server ./server
COPY data ./data
COPY --from=build /app/dist ./dist
RUN mkdir -p /app/data-runtime && chown -R node:node /app
USER node
VOLUME ["/app/data-runtime"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/items').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"
CMD ["node", "server/index.mjs"]
