#!/bin/sh
# Boot script for the OJT API container.
#
# Render has no shell or one-off jobs on the free plan, so migrations and the
# demo seed run here on every boot. The seeders are idempotent (see
# DatabaseSeederTest::test_it_can_be_seeded_more_than_once_without_duplicating_records),
# and DocumentSeeder rewrites the demo PDFs, which matters because the free
# instance's filesystem is ephemeral.
set -eu

PORT="${PORT:-10000}"

# Render assigns the port at runtime; Apache's packaged config hardcodes 80.
sed -ri "s/^Listen[[:space:]]+80[[:space:]]*$/Listen ${PORT}/" /etc/apache2/ports.conf
sed -ri "s/:80>/:${PORT}>/" /etc/apache2/sites-available/000-default.conf

cd /var/www/html

attempt=1
until php artisan migrate --force; do
    if [ "${attempt}" -ge 10 ]; then
        echo "Migrations failed after ${attempt} attempts; giving up." >&2
        exit 1
    fi
    attempt=$((attempt + 1))
    echo "Database not ready, retrying in 3s (attempt ${attempt}/10)..."
    sleep 3
done

echo "Seeding demo data..."
php artisan db:seed --force

# Seeding runs as root; make sure Apache's www-data can read and write storage.
chown -R www-data:www-data storage bootstrap/cache

echo "Starting Apache on port ${PORT}..."
exec apache2-foreground
