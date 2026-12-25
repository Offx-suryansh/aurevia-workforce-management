# AUREVIA — Local Development Setup Guide

Follow this guide to build, run, and test AUREVIA on your local computer using **Java 21**, **Maven 3.9+**, and **MySQL 8.x**.

---

## 1. Prerequisites

| Tool | Minimum Version | Check Command |
|---|---|---|
| JDK | **Java 21 (LTS)** | `java -version` |
| Maven | **3.9+** | `mvn -version` |
| MySQL Server | **8.0+ or 8.4** | `mysql --version` |

### Installing Java 21 (Windows)
- Download **Eclipse Temurin JDK 21** or **Oracle JDK 21** installer for Windows x64.
- Ensure `JAVA_HOME` points to the JDK directory and `%JAVA_HOME%\bin` is in `PATH`.

### Installing Maven (Windows)
- Download the binary zip from `https://maven.apache.org/download.cgi`.
- Extract it (e.g., `C:\Tools\apache-maven-3.9.x`) and add `bin` to `PATH`.

---

## 2. Create the Local MySQL Database

Open MySQL Workbench or the `mysql` CLI and execute:

```sql
CREATE DATABASE IF NOT EXISTS employee_management
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

If you already have the `employee_management` database with existing `departments` and `employees` tables, **do not drop it**. AUREVIA keeps your existing records untouched and only adds the `app_users` table when it starts.

Optionally, apply the migration scripts manually:
```bash
mysql -u root -p employee_management < database/migrations/V1__initial_schema.sql
mysql -u root -p employee_management < database/migrations/V2__add_app_users_table.sql
```

---

## 3. Configure Environment Variables

Never hardcode database credentials or passwords in `application.properties` or commit a `.env` file.

### Windows PowerShell

```powershell
$env:DB_URL="jdbc:mysql://localhost:3306/employee_management?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC"
$env:DB_USERNAME="root"
$env:DB_PASSWORD="YOUR_LOCAL_MYSQL_PASSWORD"

# Initial administrator account (created ONLY when app_users table is empty)
$env:ADMIN_USERNAME="admin"
$env:ADMIN_EMAIL="admin@aurevia.local"
$env:ADMIN_PASSWORD="ChooseAStrongPassword123!"
```

### macOS / Linux (Bash/Zsh)

```bash
export DB_URL="jdbc:mysql://localhost:3306/employee_management?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC"
export DB_USERNAME="root"
export DB_PASSWORD="YOUR_LOCAL_MYSQL_PASSWORD"

export ADMIN_USERNAME="admin"
export ADMIN_EMAIL="admin@aurevia.local"
export ADMIN_PASSWORD="ChooseAStrongPassword123!"
```

> **Note:** If `ADMIN_PASSWORD` is omitted in local (non-`prod`) mode and no users exist yet, AUREVIA generates a random one-time bootstrap password and prints it prominently in the startup console logs.

---

## 4. Build and Run

From the `AUREVIA/` project root:

```bash
# Clean build and run all automated tests
mvn clean package

# Start the application locally
mvn spring-boot:run
```

Alternatively, run the packaged JAR directly:

```bash
java -jar target/aurevia.jar
```

Open your browser at:

```text
http://localhost:8080
```

You will be redirected to `/login.html`. Sign in with your `ADMIN_USERNAME` and `ADMIN_PASSWORD`.

---

## 5. Running Automated Tests

AUREVIA includes automated Spring Boot integration tests powered by an in-memory **H2** database (configured strictly in `src/test/resources/application-test.properties` with `scope: test`, so H2 is never included in the production JAR).

```bash
mvn test
```

The test suite verifies:
- Spring application context loading
- Public health endpoint (`/api/health`)
- Unauthenticated API access blocked with `401 Unauthorized`
- Unauthenticated browser navigation redirected to `/login.html`
- Valid form login & session profile (`/api/auth/me`) without password hash exposure
- Invalid login rejected with `401`
- Full `ADMIN` CRUD lifecycle for departments & employees (including duplicate check & `409 Conflict` when deleting an occupied department)
- `HR` role authorization boundaries (`403 Forbidden` on deletes, department mutations, and `/api/users`)
- Bean Validation errors and CSRF enforcement

---

## 6. Testing API Endpoints with `curl`

Because AUREVIA protects APIs with **session cookies + CSRF tokens**, pass a cookie jar and CSRF header when testing from a terminal:

```bash
# 1. Check health (public)
curl http://localhost:8080/api/health

# 2. Fetch CSRF token and store cookie
CSRF=$(curl -s -c cookies.txt http://localhost:8080/api/auth/csrf | python3 -c "import sys,json; print(json.load(sys.stdin)['token'])")

# 3. Sign in
curl -i -b cookies.txt -c cookies.txt \
  -H "X-XSRF-TOKEN: $CSRF" \
  -d "username=admin&password=YOUR_ADMIN_PASSWORD" \
  http://localhost:8080/api/auth/login

# 4. Read employees (requires session)
curl -b cookies.txt http://localhost:8080/emp

# 5. Refresh CSRF token for mutating requests
CSRF=$(curl -s -b cookies.txt -c cookies.txt http://localhost:8080/api/auth/csrf | python3 -c "import sys,json; print(json.load(sys.stdin)['token'])")

# 6. Create a department
curl -b cookies.txt -H "Content-Type: application/json" -H "X-XSRF-TOKEN: $CSRF" \
  -d '{"name":"Engineering"}' \
  http://localhost:8080/departments
```
