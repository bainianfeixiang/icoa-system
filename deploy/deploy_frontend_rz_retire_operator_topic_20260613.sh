#!/usr/bin/env bash
set -euo pipefail

PKG=/opt/icoa/releases/icoa-frontend-rz-retire-operator-topic-20260613-224242.tgz
TMP=/tmp/icoa-frontend-rz-retire-operator-topic
TS=$(date +%Y%m%d-%H%M%S)
BK=/opt/icoa/backups/frontend-rz-retire-operator-topic-$TS

rm -rf "$TMP"
mkdir -p "$TMP" "$BK" /opt/icoa/frontend
tar -xzf "$PKG" -C "$TMP"

cp -a /opt/icoa/frontend/. "$BK"/
rm -rf /opt/icoa/frontend/*
cp -a "$TMP"/. /opt/icoa/frontend/
chown -R root:root /opt/icoa/frontend

nginx -t
nginx -s reload || /etc/init.d/nginx reload || true

echo "Deployed rz frontend package: $PKG"
echo "Backup: $BK"
