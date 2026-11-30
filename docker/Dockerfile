FROM mcr.microsoft.com/playwright:v1.58.0-noble

WORKDIR /app
COPY server/package*.json ./
RUN npm install --omit=dev
COPY server/ ./
RUN mkdir -p storage/jobs && chown -R pwuser:pwuser /app
ENV NODE_ENV=production
USER pwuser
EXPOSE 5000
CMD ["npm", "start"]
