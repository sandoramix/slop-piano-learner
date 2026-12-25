FROM node:24
WORKDIR /app
COPY . .
# the build tools are dev dependencies, so ask for them even when NODE_ENV is production
RUN npm ci --include=dev && npm run build
EXPOSE 3000
CMD ["npm", "start"]