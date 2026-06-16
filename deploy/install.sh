#!/usr/bin/env bash
set -euo pipefail

if [[ $EUID -ne 0 ]]; then
  echo "Run this script with sudo." >&2
  exit 1
fi

PACKAGE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DB_NAME="${ICOA_DB_NAME:-icoa}"
DB_USER="${ICOA_DB_USER:-icoa}"
DB_PASSWORD="${ICOA_DB_PASSWORD:-}"
TOKEN_SECRET="${ICOA_TOKEN_SECRET:-}"
ADMIN_PASSWORD="${ICOA_ADMIN_PASSWORD:-}"

if [[ -z "$DB_PASSWORD" || -z "$TOKEN_SECRET" || -z "$ADMIN_PASSWORD" ]]; then
  echo "Set ICOA_DB_PASSWORD, ICOA_TOKEN_SECRET, and ICOA_ADMIN_PASSWORD before running." >&2
  exit 1
fi

chown root:root /tmp /var/tmp
chmod 1777 /tmp /var/tmp

id icoa >/dev/null 2>&1 || useradd --system --home-dir /var/lib/icoa --shell /sbin/nologin icoa
install -d -o icoa -g icoa /opt/icoa /var/lib/icoa/uploads /var/lib/icoa/excel-staging
install -d -m 0750 /etc/icoa
install -d -m 0755 /var/www/icoa

install -o icoa -g icoa -m 0644 "$PACKAGE_DIR/icoa.jar" /opt/icoa/icoa.jar
rm -rf /var/www/icoa/*
cp -a "$PACKAGE_DIR/frontend/." /var/www/icoa/

mysql < "$PACKAGE_DIR/schema.sql"
mysql <<SQL
UPDATE \`${DB_NAME}\`.sys_user SET password='${ADMIN_PASSWORD}' WHERE username='admin';
CREATE USER IF NOT EXISTS '${DB_USER}'@'127.0.0.1' IDENTIFIED BY '${DB_PASSWORD}';
ALTER USER '${DB_USER}'@'127.0.0.1' IDENTIFIED BY '${DB_PASSWORD}';
GRANT SELECT, INSERT, UPDATE, DELETE ON \`${DB_NAME}\`.* TO '${DB_USER}'@'127.0.0.1';
FLUSH PRIVILEGES;
SQL

cat > /etc/icoa/icoa.env <<EOF
ICOA_DB_USER=${DB_USER}
ICOA_DB_PASSWORD=${DB_PASSWORD}
ICOA_TOKEN_SECRET=${TOKEN_SECRET}
ICOA_UPLOAD_DIR=/var/lib/icoa/uploads
ICOA_EXCEL_STAGING_DIR=/var/lib/icoa/excel-staging
ICOA_CORS_ORIGINS=${ICOA_CORS_ORIGINS:-http://localhost,https://icoa.9001rz.cn}
SPRING_DATASOURCE_URL=jdbc:mysql://127.0.0.1:3306/${DB_NAME}?useUnicode=true&characterEncoding=utf8&useSSL=true&serverTimezone=Asia/Shanghai
SPRING_SQL_INIT_MODE=never
EOF
chmod 0600 /etc/icoa/icoa.env

install -m 0644 "$PACKAGE_DIR/icoa.service" /etc/systemd/system/icoa.service
# 备份旧 Nginx 配置后再覆盖
if [ -f /etc/nginx/conf.d/icoa.conf ]; then
  cp /etc/nginx/conf.d/icoa.conf /etc/nginx/conf.d/icoa.conf.bak.$(date +%Y%m%d%H%M%S)
fi
install -m 0644 "$PACKAGE_DIR/icoa-nginx.conf" /etc/nginx/conf.d/icoa.conf

nginx -t
systemctl daemon-reload
systemctl enable --now mariadb redis nginx icoa
systemctl restart nginx icoa

echo "ICOA installation completed."
echo "Check: systemctl status icoa --no-pager"
echo "Open the /icoa/ path on your configured domain."
