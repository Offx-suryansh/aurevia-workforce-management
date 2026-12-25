# AUREVIA — Database Setup & Migration Guide

AUREVIA uses **MySQL 8.4** (compatible with MySQL 8.0+) with the **InnoDB** engine and `utf8mb4_unicode_ci` character set.

---

## Preserved Schema (Existing Data Is Untouched)

| Table | Purpose | Notes |
|---|---|---|
| `departments` | Organization departments (`id`, `name` UNIQUE) | Identical to original project |
| `employees` | Employee records (`id`, `name`, `email`, `department_id` FK, `salary`) | Identical to original project |
| `app_users` | Authenticated `ADMIN` & `HR` accounts (BCrypt password hashes) | **Additive table** added by AUREVIA |

No existing columns were removed or renamed, and no destructive migrations are ever run.

---

## Migration Scripts (`database/migrations/`)

1. **`V1__initial_schema.sql`** — Creates `departments` and `employees` using `CREATE TABLE IF NOT EXISTS`.
2. **`V2__add_app_users_table.sql`** — Creates `app_users` using `CREATE TABLE IF NOT EXISTS`.

In Docker Compose, `./database/migrations` is mounted read-only to `/docker-entrypoint-initdb.d:ro` so MySQL initializes fresh volumes automatically.

For existing databases (already containing `departments` and `employees`), AUREVIA runs safely with `JPA_DDL_AUTO=update` (which only creates the missing `app_users` table). Once verified in production, you may optionally switch to:

```env
JPA_DDL_AUTO=validate
```

---

## Private Networking Requirement

In production (`docker-compose.yml`):
- MySQL binds **only** to the internal Docker network `aurevia_internal`.
- Port `3306` is **never published** to the host or internet.
- The application authenticates with a dedicated least-privilege database user (`DB_USERNAME=aurevia_app`), not `root`.

---

## Backups & Restores

```bash
# Create compressed timestamped backup in ./backups/
./deployment/backup.sh

# Restore from a backup (interactive confirmation required)
./deployment/restore.sh backups/aurevia-YYYYMMDD-HHMMSS.sql.gz
```
