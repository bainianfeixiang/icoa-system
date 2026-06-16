#!/usr/bin/env bash
set -euo pipefail

PKG="/opt/icoa/releases/icoa-rz-dashboard-announcement-dialog-20260616.tgz"
TMP="/tmp/icoa-rz-dashboard-announcement-dialog"
BACKUP="/opt/icoa/backups/dashboard-announcement-dialog-$(date +%Y%m%d-%H%M%S)"
ROOT_FRONTEND="/opt/icoa-root/frontend"
MAIN_JS="index-CsLPCyft.js"
MAIN_CSS="index-9uCFbAdQ.css"

rm -rf "$TMP"
mkdir -p "$TMP" "$BACKUP" "$ROOT_FRONTEND/assets"
tar -xzf "$PKG" -C "$TMP"

mkdir -p "$BACKUP/frontend-root"
cp -a "$ROOT_FRONTEND"/. "$BACKUP/frontend-root"/

cp -a "$TMP/frontend/assets"/. "$ROOT_FRONTEND/assets"/
sed -i -E "s#src=\"/assets/index-[^\"]+\\.js\"#src=\"/assets/${MAIN_JS}\"#" "$ROOT_FRONTEND/index.html"
sed -i -E "s#href=\"/assets/index-[^\"]+\\.css\"#href=\"/assets/${MAIN_CSS}\"#" "$ROOT_FRONTEND/index.html"
test -f "$ROOT_FRONTEND/assets/$MAIN_JS"
test -f "$ROOT_FRONTEND/assets/$MAIN_CSS"
chown -R root:root "$ROOT_FRONTEND"

nginx -t
nginx -s reload || /etc/init.d/nginx reload || true

rm -rf "$TMP"
echo "Deployed dashboard announcement read dialog"
echo "Main JS: /assets/$MAIN_JS"
echo "Main CSS: /assets/$MAIN_CSS"
echo "Backup: $BACKUP"
