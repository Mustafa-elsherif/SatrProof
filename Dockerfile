FROM node:24.24.0-bookworm-slim
WORKDIR /opt/satrproof
RUN mkdir -p /srv/data && chown node:node /srv/data && chmod 700 /srv/data
COPY --chown=root:root server.mjs package.json ./
COPY --chown=root:root lib/ ./lib/
COPY --chown=root:root web/ ./web/
COPY --chown=root:root tools/admin.mjs ./tools/admin.mjs
ENV DATA_DIR=/srv/data BIND=0.0.0.0 PORT=8787
USER node
EXPOSE 8787
CMD ["node","server.mjs"]
