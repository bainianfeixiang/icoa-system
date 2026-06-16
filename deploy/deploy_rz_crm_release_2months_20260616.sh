#!/usr/bin/env bash
set -euo pipefail

PKG="/opt/icoa/releases/icoa-rz-crm-release-2months-20260616.tgz"
TMP="/tmp/icoa-rz-crm-release-2months"
BACKUP="/opt/icoa/backups/crm-release-2months-$(date +%Y%m%d-%H%M%S)"
JAR="/opt/icoa/icoa.jar"
ROOT_FRONTEND="/opt/icoa-root/frontend"
MAIN_JS="index-Bc_RK6vY.js"
MAIN_CSS="index-Nrx6AOzs.css"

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

nginx -t
nginx -s reload || /etc/init.d/nginx reload || true

rm -rf "$TMP"
echo "Deployed CRM release 2 months rule"
echo "Main JS: /assets/$MAIN_JS"
echo "Main CSS: /assets/$MAIN_CSS"
echo "Backup: $BACKUP"
