# ICOA Traditional Linux Deployment

For new environments, prefer the Docker Compose workflow in the repository root
`README.md`. This directory is retained for systemd and Nginx installations.

This package deploys the ICOA frontend, Spring Boot backend, Nginx route, and systemd service.

## Server Prerequisites

- Java 17
- Nginx
- Redis
- MariaDB 10.5
- A Linux host using systemd

## Upload

Upload `icoa-deploy-20260607.tgz` to the server, for example `/home/admin/icoa-deploy-20260607.tgz`.

## Install

```bash
cd /home/admin
mkdir -p icoa-deploy
tar -xzf icoa-deploy-20260607.tgz -C icoa-deploy

export ICOA_DB_PASSWORD="$(openssl rand -base64 24 | tr -d '/+=')"
export ICOA_TOKEN_SECRET="$(openssl rand -base64 48 | tr -d '/+=')"
export ICOA_ADMIN_PASSWORD="$(openssl rand -base64 18 | tr -d '/+=')"

echo "DB password: ${ICOA_DB_PASSWORD}"
echo "Admin password: ${ICOA_ADMIN_PASSWORD}"
sudo -E bash icoa-deploy/install.sh
```

Keep the printed database password privately. Do not post it in chat or screenshots.
Set `ICOA_CORS_ORIGINS` before installation when the site is accessed from a
domain other than localhost.

HTTPS should be terminated by your cloud load balancer or by a separate
certificate-enabled Nginx server block. The included config is intentionally
domain-neutral and listens on HTTP port 80.

## Verify

```bash
sudo systemctl status icoa --no-pager
sudo journalctl -u icoa -n 120 --no-pager
curl -i http://127.0.0.1:8081/api/auth/login
curl -I http://127.0.0.1/icoa/
```

Open (replace the domain with your own deployment address):

```text
https://your-domain.example/icoa/
```

Initial account is inserted by `schema.sql`:

```text
username: admin
password: printed as Admin password during installation
```

The deployment script replaces the weak default password before the application starts.
