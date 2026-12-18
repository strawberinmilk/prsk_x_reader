FROM node:22.14-alpine3.20

ENV LANG=ja_JP.UTF-8

WORKDIR /app

COPY api/.yarn/ .yarn/
COPY api/.yarnrc.yml ./
COPY api/package.json api/yarn.lock ./

RUN yarn --version \
 && yarn install --immutable

COPY api/. .

CMD ["yarn", "start:dev"]
