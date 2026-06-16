#!/usr/bin/env bash
set -euo pipefail

TS=20260612-2006
PKG=/opt/icoa/releases/icoa-frontend-pc-logo-large-20260612-2006.tgz
TMP=/tmp/icoa-frontend-pc-logo-large-$TS
BK=/opt/icoa/backups/frontend-pc-logo-large-$TS

rm -rf "$TMP"
mkdir -p "$TMP" "$BK"
tar -xzf "$PKG" -C "$TMP"

cp -a /opt/icoa/frontend/. "$BK"/
rm -rf /opt/icoa/frontend/*
cp -a "$TMP"/. /opt/icoa/frontend/
chown -R root:root /opt/icoa/frontend

nginx -t
nginx -s reload || /etc/init.d/nginx reload || true

rm -rf "$TMP"
echo "BACKUP=$BK"
