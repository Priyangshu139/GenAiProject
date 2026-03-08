FROM node:20-alpine

WORKDIR /app

# Copy package files (including lock file for fast ci install)
COPY package.json package-lock.json ./

# Install dependencies using ci (fast, deterministic)
RUN npm ci

# Copy source code
COPY . .

# Build next.js app
RUN npm run build

# Expose Next.js port
EXPOSE 3000

# Start next.js
CMD ["npm", "start"]
