# AUREVIA — Complete Oracle Cloud Always Free Deployment Manual

This step-by-step guide assumes you have **never deployed a Java application on Oracle Cloud before**. Follow every section in order to host AUREVIA on **one Oracle Cloud Infrastructure (OCI) Always Free Ubuntu VM** with:

- **Java 21 + Spring Boot** (`aurevia` container)
- **MySQL 8.4** (`mysql` container with persistent volume, strictly private — NOT exposed to the internet)
- **Caddy 2 Reverse Proxy** (`caddy` container providing automatic HTTPS on ports `80` and `443`)
- **Single website URL** serving both frontend and backend from the same origin

> **Important Free-Tier Notice:** Oracle Cloud Always Free capacity (especially ARM Ampere A1 instances) varies by region and is **not guaranteed**. Free-tier limits, shapes, and policies are controlled by Oracle and may change over time. Always confirm the **"Always Free-eligible"** badge before clicking **Create**.

---

## SECTION A — Create Your Oracle Cloud Account & Ubuntu VM

### A.1 Create an Oracle Cloud Account
1. Go to `https://www.oracle.com/cloud/free/` and click **Start for free**.
2. Provide your email, country, name, and identity verification details (Oracle requires a valid credit/debit card for identity verification, even for Always Free accounts; you are not charged unless you upgrade to Pay As You Go).
3. **Choose your Home Region carefully:** You **cannot change** your home region later. Pick a region physically close to your users that offers Always Free compute capacity.
4. Once activated, sign in to the **OCI Console** at `https://cloud.oracle.com/`.

### A.2 Always Free vs. Paid Resources
| Resource | Always Free Eligible | Paid / Avoid |
|---|---|---|
| Compute Shape | **`VM.Standard.A1.Flex`** (ARM, up to 4 OCPUs & 24 GB RAM total across Always Free) **OR** **`VM.Standard.E2.1.Micro`** (AMD, 1 OCPU, 1 GB RAM) | Any shape without the **"Always Free-eligible"** badge |
| Boot Volume | Default **47–50 GB** (up to 200 GB total Always Free block storage) | Volumes > 200 GB combined |
| Public IP | 1 Ephemeral Public IPv4 attached to the VM | Reserved extra IPs beyond free allowance |
| Load Balancer | **Do NOT create an OCI Load Balancer** (Caddy runs inside the VM for free) | Paid Flexible Load Balancers |

> **Recommendation:** Prefer **`VM.Standard.A1.Flex` (2 OCPUs, 12 GB RAM)** or even **1 OCPU, 6 GB RAM** — both are well inside the Always Free allowance and run MySQL 8.4 + Java 21 + Caddy effortlessly. If A1 capacity is temporarily unavailable (`Out of capacity`), see **Section K** (Troubleshooting). On `VM.Standard.E2.1.Micro` (1 GB RAM), add a 2 GB swap file first (instructions in Section K).

### A.3 Create the Ubuntu VM Instance
1. In the OCI Console, open the **Navigation Menu (☰)** → **Compute** → **Instances**.
2. Click **Create instance**.
3. Name it: `aurevia-server`.
4. Under **Image and shape**:
   - Click **Change image** → select **Canonical Ubuntu** → choose **Ubuntu 24.04 Minimal/Standard** (or **22.04**). Verify it is **Always Free-eligible**.
   - Click **Change shape** → select **Ampere (`VM.Standard.A1.Flex`)** with 1–2 OCPUs and 6–12 GB RAM (or `VM.Standard.E2.1.Micro` if ARM has no capacity). Confirm the **Always Free-eligible** label appears.
5. Under **Primary VNIC / Networking**:
   - Keep **Create new virtual cloud network** and **Create new public subnet** (default).
   - Confirm **Assign a public IPv4 address** is set to **Yes**.
6. Under **Add SSH keys**:
   - Select **Generate a key pair for me**.
   - Click **Save private key** (e.g., `aurevia-ssh.key`) AND **Save public key**.
   - **Store the `.key` file safely** (for example in `C:\Users\YOURNAME\.ssh\aurevia-ssh.key`). You will not be able to download it again.
7. Under **Boot volume**: leave defaults (47 GB is Always Free eligible).
8. Click **Create** and wait 1–3 minutes until the state turns **RUNNING**.
9. Copy the **Public IP address** shown on the Instance Details page.

### A.4 Open Only Ports 22, 80, and 443 in OCI Networking
> **Security Rule:** NEVER open port `3306` (MySQL) or `8080` (Spring Boot) to `0.0.0.0/0`.

1. On the **Instance Details** page, click your **Subnet** link under *Primary VNIC*.
2. Click the **Default Security List** (e.g., `Default Security List for vcn-...`).
3. Click **Add Ingress Rules** and add these two rules (port 22 SSH already exists):
   - **Rule 1 (HTTP for Caddy & Let's Encrypt validation):**
     - Source CIDR: `0.0.0.0/0`
     - IP Protocol: `TCP`
     - Destination Port Range: `80`
     - Description: `HTTP`
   - **Rule 2 (HTTPS):**
     - Source CIDR: `0.0.0.0/0`
     - IP Protocol: `TCP`
     - Destination Port Range: `443`
     - Description: `HTTPS`
   - **Rule 3 (Optional HTTP/3 QUIC):**
     - Source CIDR: `0.0.0.0/0`
     - IP Protocol: `UDP`
     - Destination Port Range: `443`
     - Description: `HTTP3`
4. Click **Add Ingress Rules**.

---

## SECTION B — Connect to Your Server from Windows (PowerShell)

Open **PowerShell** on Windows (no extra software like PuTTY is required on Windows 10/11).

### B.1 Move & Lock Down Your Private SSH Key
Windows OpenSSH rejects private keys if other users can read them. Run:

```powershell
# Create .ssh folder if missing
New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\.ssh" | Out-Null

# Move downloaded key (adjust the Downloads filename if different)
Move-Item "$env:USERPROFILE\Downloads\aurevia-ssh.key" "$env:USERPROFILE\.ssh\aurevia-ssh.key" -Force

# Restrict permissions to ONLY your Windows user
icacls "$env:USERPROFILE\.ssh\aurevia-ssh.key" /inheritance:r
icacls "$env:USERPROFILE\.ssh\aurevia-ssh.key" /grant:r "$($env:USERNAME):(R)"
```

### B.2 Connect via SSH
Replace `YOUR_PUBLIC_IP` with the VM's public IP from OCI:

```powershell
ssh -i "$env:USERPROFILE\.ssh\aurevia-ssh.key" ubuntu@YOUR_PUBLIC_IP
```

Type `yes` when prompted about the host authenticity fingerprint. You should now see the Ubuntu terminal prompt: `ubuntu@aurevia-server:~$`.

> **Common fix:** If you see `Permission denied (publickey)`, make sure the username is `ubuntu` (not `root` or `opc`, which is for Oracle Linux) and that you passed the exact matching `.key` file.

---

## SECTION C — Install Required Software (Docker, Compose, Git, Firewall)

You can run the bundled setup script after uploading the project (Section D), **OR** install manually right now. Installing manually first is easy to verify:

```bash
# 1. Update Ubuntu package index and upgrade installed packages
sudo apt-get update -y && sudo apt-get upgrade -y

# 2. Install base tools required for Docker repo, ZIP extraction, and firewall
sudo apt-get install -y ca-certificates curl gnupg git unzip ufw

# 3. Add Docker's official GPG key
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg

# 4. Register Docker's official APT repository (automatically detects ARM64 or AMD64)
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

# 5. Install Docker Engine and the Docker Compose plugin
sudo apt-get update -y
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# 6. Enable Docker on reboot and allow 'ubuntu' user to run docker without sudo
sudo systemctl enable --now docker
sudo usermod -aG docker ubuntu

# 7. Configure Ubuntu firewall (SSH, HTTP, HTTPS ONLY — never 3306 or 8080!)
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 443/udp
sudo ufw --force enable
```

**Important:** Log out and reconnect so the `docker` group applies:

```bash
exit
```
Reconnect from Windows PowerShell, then verify:
```bash
docker --version
docker compose version
```

*(Alternatively, after uploading the ZIP in Section D, you can run `sudo bash deployment/oracle-setup.sh` to execute these exact steps automatically.)*

---

## SECTION D — Upload the AUREVIA Project

### Method 1 — Upload Final ZIP Directly from Windows (No GitHub Needed)

Run this **in Windows PowerShell** (NOT inside SSH):

```powershell
scp -i "$env:USERPROFILE\.ssh\aurevia-ssh.key" `
  "C:\path\to\AUREVIA-FINAL.zip" `
  ubuntu@YOUR_PUBLIC_IP:/home/ubuntu/
```

Then SSH into the server and extract it:

```bash
ssh -i "$env:USERPROFILE\.ssh\aurevia-ssh.key" ubuntu@YOUR_PUBLIC_IP
```

On the Ubuntu server:

```bash
cd ~
unzip AUREVIA-FINAL.zip
cd ~/AUREVIA
chmod +x deployment/*.sh
ls -la
```

### Method 2 — Clone from GitHub (Optional)

If you pushed the project to your own **private** GitHub repository (never commit `.env`!):

```bash
cd ~
git clone https://github.com/YOUR-USERNAME/AUREVIA.git
cd ~/AUREVIA
chmod +x deployment/*.sh
```

---

## SECTION E — Database Configuration (Private MySQL 8.4)

AUREVIA runs **MySQL 8.4** inside Docker on the **private internal network** `aurevia_internal`:

- **Database Name:** `employee_management` (configurable via `DB_NAME`)
- **Application User:** `aurevia_app` (least-privilege app user, NOT `root`)
- **Persistent Storage:** Named Docker volume `aurevia_mysql_data` mounted to `/var/lib/mysql` — **your records survive container restarts, rebuilds, and updates.**
- **Private Access Only:** `docker-compose.yml` has **NO `ports:` mapping** for `mysql`. Port `3306` is unreachable from the internet.
- **Health Checks:** Spring Boot waits (`depends_on: condition: service_healthy`) until `mysqladmin ping` confirms MySQL is accepting connections.
- **Initial Schema:** On the very first boot of an empty volume, MySQL automatically executes:
  - `database/migrations/V1__initial_schema.sql` (`departments` & `employees`)
  - `database/migrations/V2__add_app_users_table.sql` (`app_users`)

### Migrating Existing Data into the Oracle VM
If you already have records in a local MySQL database:
1. Export locally:
   ```bash
   mysqldump -u root -p --no-tablespaces employee_management departments employees > existing-hr-data.sql
   ```
2. Upload to the VM with `scp`:
   ```powershell
   scp -i "$env:USERPROFILE\.ssh\aurevia-ssh.key" existing-hr-data.sql ubuntu@YOUR_PUBLIC_IP:~/AUREVIA/
   ```
3. After starting the stack (Section H), import cleanly:
   ```bash
   ./deployment/restore.sh existing-hr-data.sql
   ```
4. Delete the temporary SQL dump file from the server once verified: `rm -f ~/AUREVIA/existing-hr-data.sql`.

---

## SECTION F — Configure Environment Variables (`.env`)

On the Ubuntu server inside `~/AUREVIA`:

```bash
cp .env.example .env
```

Generate three strong random passwords (run each command and copy the output):

```bash
openssl rand -base64 24   # Use for DB_PASSWORD
openssl rand -base64 24   # Use for MYSQL_ROOT_PASSWORD
openssl rand -base64 18   # Use for ADMIN_PASSWORD
```

Edit `.env` with `nano`:

```bash
nano .env
```

Example `.env` (replace every placeholder with your own values):

```env
APP_DOMAIN=hr.yourdomain.com
ACME_EMAIL=you@yourdomain.com
SESSION_COOKIE_SECURE=true

DB_NAME=employee_management
DB_USERNAME=aurevia_app
DB_PASSWORD=PASTE_STRONG_DB_PASSWORD_HERE
MYSQL_ROOT_PASSWORD=PASTE_DIFFERENT_ROOT_PASSWORD_HERE

DB_URL=jdbc:mysql://localhost:3306/employee_management?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC
JPA_DDL_AUTO=update

ADMIN_USERNAME=admin
ADMIN_EMAIL=you@yourdomain.com
ADMIN_FULL_NAME=Workspace Administrator
ADMIN_PASSWORD=PASTE_STRONG_ADMIN_PASSWORD_MIN_10_CHARS

HR_USERNAME=
HR_EMAIL=
HR_FULL_NAME=HR Manager
HR_PASSWORD=

SESSION_TIMEOUT=30m
JAVA_OPTS=-Xms128m -Xmx512m -XX:+UseG1GC -Djava.security.egd=file:/dev/./urandom
MYSQL_BUFFER_POOL_SIZE=256M
```

Save in `nano`: press `Ctrl+O`, `Enter`, then `Ctrl+X`.

Restrict permissions on `.env`:

```bash
chmod 600 .env
```

> **Security Rule:** `.env` is listed in `.gitignore` and `.dockerignore`. Never commit it to GitHub or send it via public chat.

---

## SECTION G — Domain Name & Automatic HTTPS (Caddy)

### G.1 Conventional Public HTTPS Requires a Domain Name
Let's Encrypt and standard public Certificate Authorities issue trusted HTTPS certificates for **domain names**, not bare IPv4 addresses.

#### If you already own a domain (recommended):
1. Open your DNS provider (Cloudflare, Namecheap, GoDaddy, Porkbun, etc.).
2. Add an **`A` record**:
   - **Type:** `A`
   - **Name / Host:** `hr` (for `hr.yourdomain.com`) or `@` (for root domain)
   - **Value / IPv4 Address:** `YOUR_PUBLIC_IP`
   - **TTL:** Auto / 300 seconds
   - *(If using Cloudflare, start with DNS-only / gray cloud until Caddy verifies the certificate, then switch to Full (Strict) if desired.)*
3. Verify DNS propagated from your computer or server:
   ```bash
   nslookup hr.yourdomain.com
   ```
   Wait until it resolves to `YOUR_PUBLIC_IP`.
4. Ensure `.env` has:
   ```env
   APP_DOMAIN=hr.yourdomain.com
   SESSION_COOKIE_SECURE=true
   ```
5. Caddy automatically obtains and renews a valid TLS certificate via HTTPS when started in Section H.

#### Free-Domain Limitations (If You Don't Have a Paid Domain)
- Free dynamic DNS hostnames (e.g., DuckDNS) sometimes work with Let's Encrypt, **but** they face shared rate limits, reliability quirks, and weaker enterprise trust than owning a domain.
- Some free-tier domain registrars restrict DNS records or reclaim domains after inactivity.
- **If you have NO domain yet** and want to verify the app temporarily using only the public IP:
  - Set `APP_DOMAIN=:80` and `SESSION_COOKIE_SECURE=false` in `.env`.
  - Access via `http://YOUR_PUBLIC_IP` (unencrypted HTTP — **use ONLY dummy test records**, never real employee data or real passwords).
  - Switch immediately to a real domain + `APP_DOMAIN=hr.yourdomain.com` + `SESSION_COOKIE_SECURE=true` before production use.

### G.2 Verify SSL Certificate After Startup
```bash
curl -Iv https://hr.yourdomain.com/api/health
```
Look for `HTTP/2 200` and `SSL certificate verify ok`.

---

## SECTION H — Start, Monitor & Update the Application

### Build and Start (Recommended Script)
```bash
cd ~/AUREVIA
./deployment/deploy.sh
```

Or run Docker Compose directly:
```bash
# Build and start all 3 containers in the background
docker compose up -d --build

# Check container status & health
docker compose ps

# Follow live logs (press Ctrl+C to exit)
docker compose logs -f
docker compose logs -f aurevia
docker compose logs -f caddy
docker compose logs -f mysql

# Restart AUREVIA only
docker compose restart aurevia

# Stop everything (data volume is PRESERVED!)
docker compose down

# Update to a new version (after uploading new source code)
docker compose up -d --build --remove-orphans
```

> **Never run `docker compose down -v`** in production unless you intentionally want to **erase the MySQL data volume**.

---

## SECTION I — Final Production Verification Checklist

Complete every item before sharing the live URL:

- [ ] Website loads over HTTPS (`https://hr.yourdomain.com`) with valid padlock certificate.
- [ ] Unauthenticated visit redirects to `/login.html`.
- [ ] Sign-in succeeds with `ADMIN_USERNAME` and `ADMIN_PASSWORD`.
- [ ] Topbar displays **System online** (green status dot).
- [ ] Database health check returns `{"status":"UP","application":"AUREVIA"}` at `/api/health`.
- [ ] Creating a department works and appears immediately in the grid.
- [ ] Creating an employee works and updates Overview KPIs & Analytics charts.
- [ ] Editing an employee updates the table and persists on refresh.
- [ ] Deleting a department with employees is blocked (`409 Conflict`).
- [ ] Deleting an employee works for `ADMIN` and is blocked (`403`) for `HR`.
- [ ] Running `docker compose restart aurevia mysql` preserves all employee and department records.
- [ ] Unauthenticated `curl https://hr.yourdomain.com/emp` returns `401 Unauthorized`.
- [ ] MySQL port `3306` is NOT reachable from outside (`Test-NetConnection YOUR_PUBLIC_IP -Port 3306` from Windows fails/times out).
- [ ] Settings → **Change password** works, and you have created an HR user if needed.

---

## SECTION J — Automated Backups, Restoration & Maintenance

### Run a Manual Backup
```bash
cd ~/AUREVIA
./deployment/backup.sh
```
Backups are saved with restricted permissions (`chmod 600`) in:
```text
~/AUREVIA/backups/aurevia-YYYYMMDD-HHMMSS.sql.gz
```
Old backups older than 14 days are pruned automatically.

### Schedule Daily Automatic Backups (Cron)
```bash
crontab -e
```
Add this line to back up every night at **02:30 AM**:
```cron
30 2 * * * /home/ubuntu/AUREVIA/deployment/backup.sh >> /home/ubuntu/aurevia-backup.log 2>&1
```

### Copy Backups Off-Server (Windows PowerShell)
```powershell
scp -i "$env:USERPROFILE\.ssh\aurevia-ssh.key" `
  ubuntu@YOUR_PUBLIC_IP:/home/ubuntu/AUREVIA/backups/aurevia-*.sql.gz `
  "$env:USERPROFILE\Documents\aurevia-backups\"
```

### Restore a Backup
```bash
cd ~/AUREVIA
./deployment/restore.sh backups/aurevia-YYYYMMDD-HHMMSS.sql.gz
```
Type `RESTORE` when prompted.

### Disk Space & Docker Cleanup
```bash
df -h
docker system df
docker image prune -f
```

---

## SECTION K — Troubleshooting Quick Reference

| Issue | Likely Cause | Fix |
|---|---|---|
| **SSH `Permission denied`** | Wrong key permissions or user | Use `ubuntu` user; re-run `icacls` commands in Section B.1 |
| **SSH timeout** | Firewall / wrong IP | Verify VM is RUNNING, public IP matches, and port 22 is open in OCI Security List |
| **`permission denied` on Docker socket** | User not refreshed in `docker` group | Run `exit` and SSH back in, or run `newgrp docker` |
| **Port 80/443 already in use** | Apache/Nginx preinstalled on VM | Stop it: `sudo systemctl disable --now nginx apache2` |
| **HTTPS fails / cert error** | DNS not pointing to IP or OCI Security List blocks 80/443 | Check `nslookup hr.yourdomain.com`, open TCP 80 & 443 in OCI Security List AND UFW, then `docker compose restart caddy` |
| **Ubuntu `iptables` blocks 80/443 even with UFW** | OCI Ubuntu default `REJECT` rule | Run `sudo iptables -L INPUT -n --line-numbers`; check UFW status and ensure Docker/HTTP rules are allowed |
| **MySQL connection refused** | App started before MySQL finished init | Check `docker compose ps` and `docker compose logs mysql`; wait until `healthy` |
| **DB auth failed** | Changed `DB_PASSWORD` after volume was created | Reset password inside MySQL or restore `.env` to match initial volume credentials |
| **Java `OutOfMemoryError`** | VM has only 1 GB RAM (E2.1.Micro) | Add 2 GB swap (`sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile`) and set `JAVA_OPTS=-Xms96m -Xmx320m -XX:+UseG1GC` & `MYSQL_BUFFER_POOL_SIZE=128M` |
| **OCI `Out of host capacity`** | Free-tier ARM pool busy in that AD/region | Try another Availability Domain, retry off-peak, or temporarily launch `VM.Standard.E2.1.Micro` (AMD) |

See [`TROUBLESHOOTING.md`](TROUBLESHOOTING.md) for expanded step-by-step diagnostics.
