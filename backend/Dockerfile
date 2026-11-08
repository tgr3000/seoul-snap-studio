FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY tsconfig.json ./
COPY src ./src
COPY sql ./sql
RUN npm run build
RUN mkdir -p /app/storage/photos
EXPOSE 3001
CMD ["npm", "start"]
