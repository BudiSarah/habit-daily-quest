# Use Node.js 20
FROM node:20-alpine

# Set the working directory inside the container
WORKDIR /app

# Copy package files and install production dependencies deterministically
COPY package*.json ./
RUN npm ci --omit=dev

# Copy the rest of your backend code
COPY . .

# Expose the port your app runs on
EXPOSE 5000

# Graceful shutdown: server.js handles SIGTERM/SIGINT and closes the pool.
CMD ["npm", "start"]