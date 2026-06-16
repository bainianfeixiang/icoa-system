#!/usr/bin/env bash
set -euo pipefail

TS=20260612-1940
PKG=/opt/icoa/releases/icoa-frontend-boya-logo-20260612-1940.tgz
TMP=/tmp/icoa-frontend-boya-logo-$TS
BK=/opt/icoa/backups/frontend-boya-logo-$TS

rm -rf "$TMP"
mkdir -p "$TMP" "$BK"
tar -xzf "$PKG" -C "$TMP"
cp -a /opt/icoa/frontend/. "$BK/"
rm -rf /opt/icoa/frontend/*
cp -a "$TMP/." /opt/icoa/frontend/
chown -R root:root /opt/icoa/frontend
nginx -t
systemctl reload nginx
rm -rf "$TMP"
echo "BACKUP=$BK"
