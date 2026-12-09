# Laravel API image for Render's Docker runtime.
# Render has no native PHP runtime, so we build on the official PHP 8.3 Apache image.
FROM php:8.3-apache

# --- System dependencies -----------------------------------------------------
# libpq-dev is required to compile pdo_pgsql; Render Postgres is the target DB.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libpq-dev unzip \
    && docker-php-ext-install pdo_pgsql \
    && a2enmod rewrite headers \
    && rm -rf /var/lib/apt/lists/*

# --- Composer ----------------------------------------------------------------
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

# --- PHP + Apache configuration ---------------------------------------------
COPY docker/php.ini /usr/local/etc/php/conf.d/ojt.ini
COPY docker/apache-vhost.conf /etc/apache2/sites-available/000-default.conf
COPY docker/entrypoint.sh /usr/local/bin/ojt-entrypoint
RUN chmod +x /usr/local/bin/ojt-entrypoint

WORKDIR /var/www/html

# --- PHP dependencies (cached layer) -----------------------------------------
# Installed before the app code so edits to app/ don't reinstall vendor/.
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist --no-interaction

# --- Application code --------------------------------------------------------
COPY . .

# Create the writable storage tree, build the optimized autoloader, and hand the
# tree to Apache's user. The entrypoint re-applies ownership after seeding.
RUN mkdir -p \
        storage/app/private/ojt-documents \
        storage/framework/cache/data \
        storage/framework/sessions \
        storage/framework/views \
        storage/logs \
        bootstrap/cache \
    && composer dump-autoload --no-dev --optimize --no-interaction \
    && chown -R www-data:www-data storage bootstrap/cache

# Set a global ServerName so Apache doesn't log AH00558 at every boot.
RUN echo "ServerName localhost" >> /etc/apache2/apache2.conf

# Render assigns the listen port at runtime via $PORT (default 10000).
EXPOSE 10000

CMD ["ojt-entrypoint"]
