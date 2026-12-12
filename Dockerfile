FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY src ./src
COPY gateway ./gateway

ENV HOST=0.0.0.0
ENV GATEWAY_PORT=8080

EXPOSE 8080 4001 4002 4003 3001

CMD ["npm", "run", "start:all"]
