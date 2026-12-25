# AUREVIA — Project Overview

## Product Identity

| Attribute | Value |
|---|---|
| Product Name | **AUREVIA** |
| Descriptor | **WORKFORCE INTELLIGENCE** |
| Tagline | **People. Performance. Progress.** |
| Sidebar | Dark Navy (`#111827`) |
| Workspace Background | Clean Light Gray (`#F5F6F8`) |
| Card Surface | Crisp White (`#FFFFFF`) |
| Primary Accent | Champagne Gold (`#B99A68`) |
| Primary Text | Deep Slate Ink (`#182230`) |
| Muted Text | Slate Gray (`#8490A0`) |
| Borders | Hairline Neutral (`#E7E9ED`) |
| Typography | `Manrope` (headings/KPIs) + `Inter` (UI/body) |

---

## Architecture Summary

AUREVIA uses a **single-origin full-stack architecture**:

- **Backend:** Java 21, Spring Boot 4.1.2, Spring Web MVC, Spring Security 7, Spring Data JPA / Hibernate, Jakarta Bean Validation, Spring Boot Actuator.
- **Database:** MySQL 8.4 (InnoDB, `utf8mb4`). Existing tables (`departments`, `employees`) are preserved intact. Authentication uses an additive table (`app_users`).
- **Frontend:** Vanilla HTML5, CSS3, and ES6 JavaScript served directly from Spring Boot's `src/main/resources/static/` classpath. Icons use Lucide; charts use Chart.js; Excel export uses SheetJS (`xlsx`).
- **Production Edge (Oracle Cloud VM):** Caddy 2 terminates TLS (automatic Let's Encrypt HTTPS) and proxies traffic over a private Docker bridge network to `aurevia:8080`, which connects privately to `mysql:3306`.

---

## Historical Note

AUREVIA is the complete brand, security, UI, and deployment transformation of the original `Nexus-HR-Full-Stack-main` application. All legacy REST endpoint paths (`/emp`, `/departments`) and database tables (`employees`, `departments`) were intentionally preserved for full backward compatibility.

---

## API Endpoint Reference

### Authentication & Health

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | Public | Lightweight DB connectivity probe (`UP`/`DOWN`) |
| GET | `/actuator/health` | Public | Spring Boot Actuator health probe (no details exposed) |
| GET | `/api/auth/csrf` | Public | Issues `XSRF-TOKEN` cookie & returns token JSON |
| POST | `/api/auth/login` | Public (CSRF) | Form-encoded `username` & `password` sign-in |
| POST | `/api/auth/logout` | Authenticated (CSRF) | Invalidates session & clears `AUREVIA_SESSION` cookie |
| GET | `/api/auth/me` | Authenticated | Returns signed-in user profile (never returns password hash) |
| POST | `/api/auth/change-password` | Authenticated (CSRF) | Changes signed-in user's password |

### Employees (Preserved API Contract)

| Method | Endpoint | Roles Allowed | Description |
|---|---|---|---|
| GET | `/emp` | `ADMIN`, `HR` | List all employees |
| GET | `/emp/{id}` | `ADMIN`, `HR` | Retrieve one employee |
| POST | `/emp` | `ADMIN`, `HR` | Create a new employee (validated) |
| PUT | `/emp/{id}` | `ADMIN`, `HR` | Update an existing employee (validated) |
| DELETE | `/emp/{id}` | `ADMIN` | Permanently delete an employee |

### Departments (Preserved API Contract)

| Method | Endpoint | Roles Allowed | Description |
|---|---|---|---|
| GET | `/departments` | `ADMIN`, `HR` | List all departments |
| GET | `/departments/{id}` | `ADMIN`, `HR` | Retrieve one department |
| POST | `/departments` | `ADMIN` | Create department (duplicate-checked) |
| PUT | `/departments/{id}` | `ADMIN` | Rename department (duplicate-checked) |
| DELETE | `/departments/{id}` | `ADMIN` | Delete department (blocked with `409` if employees exist) |

### User Management (Admin Only)

| Method | Endpoint | Roles Allowed | Description |
|---|---|---|---|
| GET | `/api/users` | `ADMIN` | List workspace accounts |
| POST | `/api/users` | `ADMIN` | Provision a new `ADMIN` or `HR` account |
| DELETE | `/api/users/{id}` | `ADMIN` | Remove account (prevents self-delete & last-admin delete) |

---

## No Fabricated Data Policy

Every number, table row, and chart in AUREVIA is calculated live from the MySQL database via `/emp` and `/departments`. Because the existing `employees` table does not store hire dates, no fictional hiring-growth timeline is shown.
