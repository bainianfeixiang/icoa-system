#!/usr/bin/env bash
set -euo pipefail

PKG="/opt/icoa/releases/icoa-frontend-rz-crm-service-interest-fix-20260616-120503.tgz"
TMP="/tmp/icoa-root-frontend-crm-service-interest-fix"
FRONTEND="/opt/icoa-root/frontend"
BACKUP="/opt/icoa/backups/frontend-rz-subdomain-crm-service-interest-fix-$(date +%Y%m%d-%H%M%S)"
MAIN_JS="index-DWrc9wbp.js"
MAIN_CSS="index-Ca1vNHC_.css"

rm -rf "$TMP"
mkdir -p "$TMP" "$BACKUP" "$FRONTEND/assets"

tar -xzf "$PKG" -C "$TMP"
cp -a "$FRONTEND"/. "$BACKUP"/
cp -a "$TMP"/assets/. "$FRONTEND"/assets/

sed -i -E "s#src=\"/assets/index-[^\"]+\\.js\"#src=\"/assets/${MAIN_JS}\"#" "$FRONTEND/index.html"
sed -i -E "s#href=\"/assets/index-[^\"]+\\.css\"#href=\"/assets/${MAIN_CSS}\"#" "$FRONTEND/index.html"

test -f "$FRONTEND/assets/$MAIN_JS"
test -f "$FRONTEND/assets/$MAIN_CSS"

chown -R root:root "$FRONTEND"

nginx -t
nginx -s reload || /etc/init.d/nginx reload || true

echo "Deployed rz subdomain frontend assets from $PKG"
echo "Main JS: /assets/$MAIN_JS"
echo "Backup: $BACKUP"
