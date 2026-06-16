#!/usr/bin/env bash
set -euo pipefail

PKG="/opt/icoa/releases/icoa-frontend-rz-crm-service-interest-fix-20260616-120503.tgz"
TMP="/tmp/icoa-frontend-rz-crm-service-interest-fix"
FRONTEND="/opt/icoa/frontend"
BACKUP="/opt/icoa/backups/frontend-rz-crm-service-interest-fix-$(date +%Y%m%d-%H%M%S)"

rm -rf "$TMP"
mkdir -p "$TMP" "$BACKUP" "$FRONTEND"

tar -xzf "$PKG" -C "$TMP"
cp -a "$FRONTEND"/. "$BACKUP"/
rm -rf "$FRONTEND"/*
cp -a "$TMP"/. "$FRONTEND"/
chown -R root:root "$FRONTEND"

nginx -t
nginx -s reload || /etc/init.d/nginx reload || true

echo "Deployed rz frontend from $PKG"
echo "Backup: $BACKUP"
