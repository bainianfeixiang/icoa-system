#!/usr/bin/env bash
set -euo pipefail

PKG="/opt/icoa/releases/icoa-rz-single-login-session-20260616-122123.tgz"
TMP="/tmp/icoa-rz-single-login-session"
BACKUP="/opt/icoa/backups/single-login-session-$(date +%Y%m%d-%H%M%S)"
JAR="/opt/icoa/icoa.jar"
ROOT_FRONTEND="/opt/icoa-root/frontend"
MAIN_JS="index-BQnJ6ZEO.js"
MAIN_CSS="index-Ca1vNHC_.css"

rm -rf "$TMP"
mkdir -p "$TMP" "$BACKUP" "$ROOT_FRONTEND/assets"
tar -xzf "$PKG" -C "$TMP"

cp "$JAR" "$BACKUP/icoa.jar"
mkdir -p "$BACKUP/frontend-root"
cp -a "$ROOT_FRONTEND"/. "$BACKUP/frontend-root"/

systemctl stop icoa
cp "$TMP/icoa.jar" "$JAR"
chown icoa:icoa "$JAR"
chmod 644 "$JAR"
systemctl start icoa

sleep 8
systemctl is-active icoa
cp -a "$TMP/frontend/assets"/. "$ROOT_FRONTEND/assets"/
sed -i -E "s#src=\"/assets/index-[^\"]+\\.js\"#src=\"/assets/${MAIN_JS}\"#" "$ROOT_FRONTEND/index.html"
sed -i -E "s#href=\"/assets/index-[^\"]+\\.css\"#href=\"/assets/${MAIN_CSS}\"#" "$ROOT_FRONTEND/index.html"
test -f "$ROOT_FRONTEND/assets/$MAIN_JS"
test -f "$ROOT_FRONTEND/assets/$MAIN_CSS"
chown -R root:root "$ROOT_FRONTEND"

curl -sf -o /dev/null http://127.0.0.1:8081/api/auth/login
nginx -t
nginx -s reload || /etc/init.d/nginx reload || true

rm -rf "$TMP"
echo "Deployed single-login session rule"
echo "Main JS: /assets/$MAIN_JS"
echo "Backup: $BACKUP"
