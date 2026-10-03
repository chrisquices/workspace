FROM php:8.4-apache

RUN apt-get update && apt-get install -y \
    git curl unzip \
    ffmpeg yt-dlp gallery-dl libreoffice \
    libsqlite3-dev libonig-dev \
    libfreetype6-dev libjpeg62-turbo-dev libpng-dev libwebp-dev \
    libmagickwand-dev libcurl4-openssl-dev libzip-dev \
    nodejs npm \
    && docker-php-ext-configure gd --with-freetype --with-jpeg --with-webp \
    && docker-php-ext-install pdo pdo_sqlite mbstring exif pcntl bcmath gd curl posix zip \
    && pecl install imagick && docker-php-ext-enable imagick \
    && a2enmod rewrite \
    && sed -i 's|DocumentRoot /var/www/html|DocumentRoot /var/www/html/public|' /etc/apache2/sites-available/000-default.conf \
    && printf '<Directory /var/www/html/public>\n\tAllowOverride All\n\tRequire all granted\n</Directory>\n' >> /etc/apache2/sites-available/000-default.conf \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

RUN echo "upload_max_filesize = 10G" > /usr/local/etc/php/conf.d/uploads.ini \
    && echo "post_max_size = 10G" >> /usr/local/etc/php/conf.d/uploads.ini \
    && echo "max_execution_time = 0" >> /usr/local/etc/php/conf.d/uploads.ini \
    && echo "max_input_time = -1" >> /usr/local/etc/php/conf.d/uploads.ini

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html

COPY . .

RUN rm -f bootstrap/cache/packages.php bootstrap/cache/services.php \
    && composer install --no-dev --optimize-autoloader --no-scripts \
    && npm ci \
    && npm run build \
    && chown -R www-data:www-data /var/www/html \
    && chmod -R 755 /var/www/html/storage \
    && mkdir -p /var/www/html/data /var/www/html/downloads \
    && chown www-data:www-data /var/www/html/data /var/www/html/downloads

COPY docker/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh
ENTRYPOINT ["/entrypoint.sh"]

EXPOSE 80
