# ICOA 智慧运营管理平台

ICOA 是部署在 `/icoa/` 路径下的企业运营管理系统，包含 Vue 3 前端、Spring Boot 后端和 MySQL 数据库。

## 推荐部署：Docker Compose

要求：Docker Engine 24+、Docker Compose v2，建议至少 2 核 CPU、4 GB 内存。

```bash
git clone https://github.com/bainianfeixiang/icoa-system.git
cd icoa-system
cp .env.example .env
```

编辑 `.env`，至少替换所有 `replace-with-...` 值。随后启动：

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f backend
```

默认访问地址：

```text
http://服务器IP:8080/icoa/
```

管理员账号为 `admin`，密码是 `.env` 中的 `ICOA_ADMIN_PASSWORD`。

### 域名和 HTTPS

建议在宿主机或云负载均衡配置 HTTPS，将域名反向代理到
`http://127.0.0.1:${ICOA_HTTP_PORT}`。同时把 `.env` 中
`ICOA_CORS_ORIGINS` 设置为实际访问源，例如：

```dotenv
ICOA_CORS_ORIGINS=https://example.com
```

修改环境变量后执行：

```bash
docker compose up -d --build
```

## 数据持久化与备份

Compose 创建三个命名卷：

- `icoa-db`：MySQL 数据
- `icoa-uploads`：上传文件
- `icoa-excel-staging`：Excel 暂存文件

数据库备份示例：

```bash
docker compose exec -T db sh -c \
  'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction icoa' \
  > icoa-backup.sql
```

恢复时先停止业务写入，再导入备份：

```bash
docker compose exec -T db sh -c \
  'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" icoa' \
  < icoa-backup.sql
```

## 源码构建

前端：

```bash
cd frontend
npm ci
npm run build
```

后端：

```bash
mvn -f backend/pom.xml clean package -DskipTests
```

传统 systemd + Nginx 部署说明见 [deploy/README-deploy.md](deploy/README-deploy.md)。

## 安全要求

- 不要提交 `.env`、数据库备份、上传文件、日志、JAR、APK 或私钥。
- 生产环境必须使用随机数据库密码、JWT 密钥和管理员密码。
- AI 能力可选；仅在需要时配置 `DEEPSEEK_API_KEY`。
