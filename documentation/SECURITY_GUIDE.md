# AUREVIA — Security Guide

## Authentication & Session Architecture

- **Spring Security 7** protects all HTML workspace pages (`/`, `/index.html`, `/pages/**`) and all REST API endpoints (`/emp/**`, `/departments/**`, `/api/users/**`, `/api/auth/me`, `/api/auth/change-password`).
- **BCrypt Password Hashing** with work factor `12` (`BCryptPasswordEncoder(12)`).
- **No Public Registration:** There is no `/register` or `/signup` endpoint. Only an authenticated `ADMIN` can provision accounts via Settings → Access Management (`POST /api/users`).
- **Secure Initial Administrator Bootstrap:**
  - In production (`SPRING_PROFILES_ACTIVE=prod`), if `app_users` is empty and `ADMIN_PASSWORD` is unset, startup **fails fast** instead of creating a weak or hardcoded password.
  - In local development, if `ADMIN_PASSWORD` is unset, a cryptographically random one-time password is generated and logged to the console.
- **Session Cookies:**
  - Cookie name: `AUREVIA_SESSION`
  - `HttpOnly=true` (blocks JavaScript cookie theft)
  - `SameSite=Lax` (helps prevent cross-site request forgery)
  - `Secure=true` in production (`application-prod.properties`) behind Caddy HTTPS
  - Session fixation migration enabled (`migrateSession()`)
  - Timeout defaults to `30m`

---

## Role-Based Access Control (RBAC)

| Action | `ADMIN` | `HR` | Unauthenticated |
|---|---|---|---|
| View dashboard, analytics, reports | Yes | Yes | Redirect to `/login.html` |
| Read employees & departments | Yes | Yes | `401 Unauthorized` |
| Create / edit employees | Yes | Yes | `401 Unauthorized` |
| Delete employees | Yes | `403 Forbidden` | `401 Unauthorized` |
| Create / edit / delete departments | Yes | `403 Forbidden` | `401 Unauthorized` |
| Change own password | Yes | Yes | `401 Unauthorized` |
| Manage workspace accounts (`/api/users`) | Yes | `403 Forbidden` | `401 Unauthorized` |

---

## CSRF & HTTP Security Headers

- **CSRF:** Enabled for all state-changing requests (`POST`, `PUT`, `DELETE`) using `CookieCsrfTokenRepository.withHttpOnlyFalse()` and `X-XSRF-TOKEN` request header (handled automatically in `js/api.js`).
- **Security Headers:**
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Strict-Transport-Security` (HSTS) enabled via Spring Security
  - Restrictive `Content-Security-Policy` allowing same-origin assets plus required Google Fonts, jsDelivr, and unpkg CDNs
  - `Server` header stripped by Caddy

---

## Secrets & Environment Variables

- Zero passwords or credentials are hardcoded in Java, HTML, CSS, JS, or `application*.properties`.
- Production requires: `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `MYSQL_ROOT_PASSWORD`, `ADMIN_PASSWORD`.
- `.env` is excluded by both `.gitignore` and `.dockerignore`.
- Database errors and stack traces are never returned to clients (`server.error.include-stacktrace=never` + `GlobalExceptionHandler`).
