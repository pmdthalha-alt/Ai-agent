# Use Node.js 18 slim image for smaller size
FROM node:18-slim

# Set working directory
WORKDIR /app

# Install dependencies for compression/backup features
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy package files
COPY backend/package*.json ./

# Install Node dependencies
RUN npm ci --only=production

# Copy backend code
COPY backend/ ./

# Copy frontend (optional, for serving static files)
COPY frontend/ ./frontend/

# Create required directories
RUN mkdir -p database backups logs

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:3000/health || exit 1

# Set environment variables
ENV NODE_ENV=production

# Start the server
CMD ["node", "server.js"]
