#!/usr/bin/env bash
# ==============================================================================
# AUREVIA — MySQL Restore Script
# Usage: ./deployment/restore.sh backups/aurevia-YYYYMMDD-HHMMSS.sql.gz
# ==============================================================================
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${PROJECT_DIR}"

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <path-to-backup.sql-or-backup.sql.gz>"
  exit 1
fi

BACKUP_FILE="$1"
if [[ ! -f "${BACKUP_FILE}" ]]; then
  echo "ERROR: Backup file not found: ${BACKUP_FILE}"
  exit 1
fi

if [[ ! -f ".env" ]]; then
  echo "ERROR: .env file not found in ${PROJECT_DIR}."
  exit 1
fi

# shellcheck disable=SC1091
set -a
source .env
set +a

DB_TARGET="${DB_NAME:-employee_management}"
echo "WARNING: This will overwrite tables in database '${DB_TARGET}' using '${BACKUP_FILE}'."
read -r -p "Type RESTORE to continue: " CONFIRM
if [[ "${CONFIRM}" != "RESTORE" ]]; then
  echo "Restore cancelled."
  exit 0
fi

echo "==> Restoring database '${DB_TARGET}'..."
if [[ "${BACKUP_FILE}" == *.gz ]]; then
  gunzip -c "${BACKUP_FILE}" | docker compose exec -T mysql \
    mysql -u"${DB_USERNAME}" -p"${DB_PASSWORD}" "${DB_TARGET}"
else
  docker compose exec -T mysql \
    mysql -u"${DB_USERNAME}" -p"${DB_PASSWORD}" "${DB_TARGET}" < "${BACKUP_FILE}"
fi

echo "Database restore complete. Restart app container if needed: docker compose restart aurevia"
