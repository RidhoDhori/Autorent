# AutoRent — Node (Express + Vite build) single container
FROM node:22-alpine

WORKDIR /app

# Install dependencies (legacy-peer-deps is required by this project)
COPY package.json package-lock.json ./
RUN npm ci --legacy-peer-deps --no-audit --no-fund --foreground-scripts

# Build the React frontend into /app/dist
COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

# Data (store.json, audit trail) lives in /app/data -> mounted as a volume in docker-compose.yml
CMD ["npm", "start"]
