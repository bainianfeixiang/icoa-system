#!/usr/bin/env bash
set -euo pipefail

TS=20260612-194646
PKG=/opt/icoa/releases/icoa-deploy-sales-daily-20260612-194646.tgz
TMP=/tmp/icoa-deploy-sales-daily-$TS
BK=/opt/icoa/backups/sales-daily-$TS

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
sleep 6
systemctl is-active icoa
curl -sf -o /dev/null http://127.0.0.1:8081/api/auth/login
nginx -t
/www/server/nginx/sbin/nginx -s reload -c /www/server/nginx/conf/nginx.conf
rm -rf "$TMP"
echo "BACKUP=$BK"
