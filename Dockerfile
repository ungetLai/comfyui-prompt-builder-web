FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY . .
ENV PORT=3310
EXPOSE 3310
CMD ["npm", "start"]
