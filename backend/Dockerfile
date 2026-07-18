FROM node:22-alpine AS deps
WORKDIR /app
ENV CI=true
RUN corepack enable
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml* .npmrc* ./
RUN pnpm install --frozen-lockfile=false --config.strict-dep-builds=false

FROM node:22-alpine AS build
WORKDIR /app
ENV CI=true
ARG APP_VERSION=
ARG APP_GIT_SHA=
ARG APP_BUILT_AT=
ENV APP_VERSION=${APP_VERSION}
ENV APP_GIT_SHA=${APP_GIT_SHA}
ENV APP_BUILT_AT=${APP_BUILT_AT}
RUN corepack enable
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm prisma:generate
RUN pnpm build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PDF_FONT_PATH=/usr/share/fonts/noto/NotoSansCJK-Regular.ttc
ENV PDF_FONT_FAMILY=NotoSansCJKsc-Regular
ARG APP_VERSION=
ARG APP_GIT_SHA=
ARG APP_BUILT_AT=
ENV APP_VERSION=${APP_VERSION}
ENV APP_GIT_SHA=${APP_GIT_SHA}
ENV APP_BUILT_AT=${APP_BUILT_AT}
COPY --from=build /app/assets/fonts/NotoSansCJK-Regular.ttc /usr/share/fonts/noto/NotoSansCJK-Regular.ttc
COPY --from=build /app/assets/fonts/NOTO-CJK-COPYRIGHT.txt /usr/share/licenses/noto-cjk/COPYRIGHT.txt
RUN corepack enable
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma
EXPOSE 3000
CMD ["node", "dist/main.js"]
