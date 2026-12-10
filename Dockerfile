# A to Z in a container.
#   docker build -t atoz .
#   docker run -d --name atoz --restart unless-stopped -p 3000:3000 -v atoz-data:/data atoz
# The "-v atoz-data:/data" part is what keeps your data between restarts: do not leave it out.
FROM node:20-alpine
WORKDIR /app
COPY . .
ENV PORT=3000 DATA_DIR=/data
# On a host that sits the site behind HTTPS (most do), add:  -e TRUST_PROXY=1
RUN mkdir -p /data
VOLUME ["/data"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- http://127.0.0.1:3000/healthz >/dev/null 2>&1 || exit 1
CMD ["node", "server.js"]
