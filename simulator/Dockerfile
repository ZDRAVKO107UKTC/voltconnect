FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev || npm install --omit=dev
COPY src ./src
USER node
EXPOSE 9090
HEALTHCHECK --interval=15s --timeout=3s --retries=5 CMD wget -qO- http://localhost:9090/health || exit 1
CMD ["node", "src/index.js"]
