# AUREVIA — Troubleshooting Guide

## 1. Local Development Issues

### Maven fails with wrong Java version
- Confirm `java -version` shows **21.x**.
- Set `$env:JAVA_HOME` (Windows) or `export JAVA_HOME` (macOS/Linux) to your JDK 21 installation.

### `Communications link failure` / MySQL refused locally
- Ensure the local MySQL service is running (`Services.msc` on Windows or `sudo systemctl status mysql` on Linux).
- Confirm `DB_URL` points to `localhost:3306` and the `employee_management` database exists.

### `Access denied for user`
- Double-check `$env:DB_USERNAME` and `$env:DB_PASSWORD` in the same terminal window where you launch Maven.

---

## 2. Docker & Oracle Cloud Issues

### `Got permission denied while trying to connect to the Docker daemon socket`
You were added to the `docker` group, but your SSH session predates that change. Run `exit`, reconnect via SSH, and retry `docker ps`.

### `aurevia` container restarts continuously
Inspect the startup logs:
```bash
docker compose logs --tail=100 aurevia
```
Common causes:
1. **`ADMIN_PASSWORD is not set`** — Set a strong `ADMIN_PASSWORD` (min 10 chars) in `.env`.
2. **MySQL still initializing or wrong password** — Inspect `docker compose logs mysql`. Note that MySQL only reads `MYSQL_PASSWORD` when initializing an **empty** volume.
3. **Out of Memory** — On a 1 GB VM (`E2.1.Micro`), create a 2 GB swap file and lower `JAVA_OPTS` (`-Xms96m -Xmx320m`) and `MYSQL_BUFFER_POOL_SIZE=128M`.

### `Bind for 0.0.0.0:80 failed: port is already allocated`
Another web server (Nginx, Apache, or an old container) is listening on port 80/443. Check with:
```bash
sudo ss -tlnp | grep -E ':80|:443'
```
Stop the conflicting service (e.g., `sudo systemctl disable --now nginx apache2`) and run `docker compose up -d`.

### HTTPS certificate fails in Caddy
Check logs:
```bash
docker compose logs --tail=100 caddy
```
Verify:
1. `nslookup hr.yourdomain.com` returns your Oracle VM's exact public IP.
2. Both **OCI VCN Security List Ingress Rules** AND **Ubuntu UFW/iptables** allow TCP `80` and TCP `443`.
3. `APP_DOMAIN` in `.env` contains ONLY the hostname (e.g., `hr.yourdomain.com`), **without** `https://` or trailing `/`.

### Redirect loop or login cookie not sticking
- If running over **HTTPS** (`https://hr.yourdomain.com`), ensure `SESSION_COOKIE_SECURE=true`.
- If temporarily testing over **HTTP** (`http://YOUR_PUBLIC_IP`), set `SESSION_COOKIE_SECURE=false` and `APP_DOMAIN=:80`.

### Oracle Cloud `Out of host capacity`
Always Free ARM (`VM.Standard.A1.Flex`) capacity fluctuates. Try:
- Switching Availability Domain (AD-1 / AD-2 / AD-3).
- Retrying during off-peak hours.
- Deploying on `VM.Standard.E2.1.Micro` (with 2 GB swap configured) and migrating later if desired.

### `CSRF token invalid` or `403 Forbidden` in browser
- Hard-refresh the page (`Ctrl+Shift+R`) and sign in again after clearing stale cookies for the domain.
- Ensure you are accessing AUREVIA via one consistent origin (`https://hr.yourdomain.com`).
