#!/usr/bin/env bash
set -euo pipefail

TS=20260612-193246
PKG=/opt/icoa/releases/icoa-deploy-boya-brand-20260612-193246.tgz
TMP=/tmp/icoa-deploy-boya-$TS
BK=/opt/icoa/backups/boya-brand-$TS

rm -rf "$TMP"
mkdir -p "$TMP" "$BK"
tar -xzf "$PKG" -C "$TMP"

cp /opt/icoa/icoa.jar "$BK/icoa.jar"
mkdir -p "$BK/frontend"
cp -a /opt/icoa/frontend/. "$BK/frontend/"

systemctl stop icoa
cp "$TMP/icoa.jar" /opt/icoa/icoa.jar
rm -rf /opt/icoa/frontend/*
cp -a "$TMP/frontend/." /opt/icoa/frontend/
chown icoa:icoa /opt/icoa/icoa.jar
chmod 644 /opt/icoa/icoa.jar
chown -R root:root /opt/icoa/frontend

systemctl start icoa
sleep 5
systemctl is-active icoa
curl -sf -o /dev/null http://127.0.0.1:8081/api/auth/login
nginx -t
systemctl reload nginx
echo "BACKUP=$BK"
