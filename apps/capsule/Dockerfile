FROM alpine:3.23

RUN apk add --no-cache \
    ca-certificates \
    'composer=2.9.8-r0' \
    curl \
    gzip \
    'nodejs=24.18.1-r0' \
    'npm=11.11.0-r0' \
    'php84=8.4.21-r0' \
    php84-ctype \
    php84-curl \
    php84-dom \
    php84-iconv \
    php84-mbstring \
    php84-openssl \
    php84-pdo \
    php84-pdo_sqlite \
    php84-phar \
    php84-session \
    php84-sqlite3 \
    php84-tokenizer \
    php84-xml \
    php84-zip \
    py3-pip \
    'python3=3.12.15-r0' \
    'sqlite=3.53.4-r0' \
    tar \
    unzip

WORKDIR /workspace

RUN npm init --yes \
    && npm pkg set private=true --json \
    && npm pkg set type=module 'scripts.dev=vite' 'scripts.build=vite build' \
    && npm install --save-exact \
        typescript@5.9.3 \
        vue@3.5.43 \
        svelte@5.57.2 \
        vite@8.3.4 \
        @vitejs/plugin-vue@6.0.10 \
        @sveltejs/vite-plugin-svelte@7.3.1 \
    && npm cache clean --force

ENV PATH="/workspace/node_modules/.bin:${PATH}"

CMD ["/bin/sh"]
