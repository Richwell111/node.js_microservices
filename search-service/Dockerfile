# Use official Node.js 18 Alpine image
FROM node:18-alpine

# Set working directory
WORKDIR /use/src/app

# Copy package files first (for better caching)
COPY package*.json ./

# Install only production dependencies
RUN npm ci --only=production

# Copy rest of the application
COPY . .

# Set environment to production
ENV NODE_ENV=production

# Expose API Gateway port
EXPOSE 3004

# Start the API Gateway service
CMD ["node", "src/server.js"]
