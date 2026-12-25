# AUREVIA — Workforce Intelligence

**People. Performance. Progress.**

AUREVIA is a full-stack enterprise workforce management platform built with **Java 21**, **Spring Boot 4.1.2**, **Spring Security**, **Spring Data JPA / Hibernate**, **MySQL**, and a clean **HTML/CSS/JavaScript** frontend served from the same origin.

Designed for single-VM self-hosting on **Oracle Cloud Infrastructure (OCI) Always Free** compute with Docker Compose, private MySQL networking, and automatic HTTPS via Caddy.

---

## Key Capabilities

- **Executive Overview Dashboard** — Real-time KPIs, department distribution, and average salary charts computed strictly from live MySQL records.
- **Employee Management** — Search, filter, sort, paginate, inspect profiles, add, edit, delete (Admin only), and export CSV/Excel.
- **Department Management** — Department cards with live headcount and average compensation, duplicate protection, and safe delete guards.
- **Workforce Analytics** — Six interactive Chart.js views (headcount share, composition, department averages, individual salary distribution, compensation bands).
- **Reporting & Exports** — Branded CSV, Excel (`.xlsx`), and print-ready executive summaries.
- **Enterprise Security** — Session-based Spring Security authentication, BCrypt password hashing (cost 12), `ADMIN` and `HR` role-based access control, CSRF protection (`X-XSRF-TOKEN`), secure HttpOnly cookies, Bean Validation, global JSON exception handling, and no public registration.
- **Oracle Cloud Ready** — Multi-stage Dockerfile, Docker Compose with private MySQL 8.4 + persistent volume + health checks, Caddy HTTPS reverse proxy, and backup/restore scripts.

---

## Project Structure

```text
AUREVIA/
├── src/
│   ├── main/
│   │   ├── java/com/lamrin/EmployeeSystem/
│   │   │   ├── config/          # SecurityConfig, DataInitializer, GlobalExceptionHandler
│   │   │   ├── controller/      # Auth, Employee, Department, User, Health REST APIs
│   │   │   ├── dto/             # Validated request & response records/classes
│   │   │   ├── entity/          # Department, Employee, AppUser, Role
│   │   │   ├── repository/      # Spring Data JPA repositories
│   │   │   └── service/         # Business logic layer
│   │   └── resources/
│   │       ├── application.properties
│   │       ├── application-prod.properties
│   │       └── static/          # Branded HTML/CSS/JS frontend, SVG logo & favicon
│   └── test/                    # Automated Spring Boot + Security + CRUD tests (H2)
├── database/migrations/         # Non-destructive SQL scripts (V1 & V2)
├── deployment/                  # Caddyfile, oracle-setup.sh, deploy.sh, backup.sh, restore.sh
├── documentation/               # Complete setup, Oracle Cloud, DB, security & troubleshooting guides
├── Dockerfile
├── docker-compose.yml
├── .dockerignore
├── .env.example
├── .gitignore
├── pom.xml
├── FINAL-DELIVERY.md
└── README.md
```

---

## Quick Start

### Local Development
See [`documentation/LOCAL_SETUP.md`](documentation/LOCAL_SETUP.md).

```powershell
$env:DB_URL="jdbc:mysql://localhost:3306/employee_management?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC"
$env:DB_USERNAME="root"
$env:DB_PASSWORD="YOUR_LOCAL_MYSQL_PASSWORD"
$env:ADMIN_PASSWORD="ChooseAStrongPassword123!"
mvn spring-boot:run
```

Open `http://localhost:8080` and sign in with username `admin` and your `ADMIN_PASSWORD`.

### Production Deployment on Oracle Cloud Always Free
Follow the complete beginner-friendly step-by-step manual in [`documentation/ORACLE_CLOUD_DEPLOYMENT.md`](documentation/ORACLE_CLOUD_DEPLOYMENT.md).

---

## Documentation Index

| Document | Purpose |
|---|---|
| [`documentation/PROJECT_OVERVIEW.md`](documentation/PROJECT_OVERVIEW.md) | Architecture, brand system, API contracts, and RBAC matrix |
| [`documentation/LOCAL_SETUP.md`](documentation/LOCAL_SETUP.md) | Running locally with Java 21, Maven, and MySQL |
| [`documentation/ORACLE_CLOUD_DEPLOYMENT.md`](documentation/ORACLE_CLOUD_DEPLOYMENT.md) | Zero-to-live Oracle Cloud Always Free VM deployment guide |
| [`documentation/DATABASE_SETUP.md`](documentation/DATABASE_SETUP.md) | MySQL schema preservation, migrations, backups, and restores |
| [`documentation/SECURITY_GUIDE.md`](documentation/SECURITY_GUIDE.md) | Auth flow, CSRF, roles, secrets, and hardening checklist |
| [`documentation/TROUBLESHOOTING.md`](documentation/TROUBLESHOOTING.md) | Solutions for common local, Docker, DB, and HTTPS errors |
| [`FINAL-DELIVERY.md`](FINAL-DELIVERY.md) | Summary of changes, removals, test results, and deployment checklist |
