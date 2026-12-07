FROM node:20-alpine AS builder

WORKDIR /app

COPY package.json ./
COPY packages/saturon/package.json ./packages/saturon/
COPY packages/eslint-plugin-saturon/package.json ./packages/eslint-plugin-saturon/
COPY apps/benchmarks/package.json ./apps/benchmarks/
COPY apps/conformance/package.json ./apps/conformance/
COPY apps/demo/package.json ./apps/demo/
COPY apps/docs/package.json ./apps/docs/

RUN npm install

COPY . .
RUN npm run build --workspace=saturon
RUN npm run build --workspace=saturon-docs

EXPOSE 3000
CMD ["npm", "run", "start", "--workspace=saturon-docs"]