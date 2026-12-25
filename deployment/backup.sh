#!/usr/bin/env bash
# ==============================================================================
# AUREVIA — Automated MySQL Backup Script
# Creates a timestamped gzipped dump inside ./backups/ and prunes old backups.
# Usage: ./deployment/backup.sh
# ==============================================================================
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${PROJECT_DIR}"

if [[ ! -f ".env" ]]; then
  echo "ERROR: .env file not found in ${PROJECT_DIR}."
  exit 1
fi

# shellcheck disable=SC1091
set -a
source .env
set +a

BACKUP_DIR="${PROJECT_DIR}/backups"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
OUT_FILE="${BACKUP_DIR}/aurevia-${TIMESTAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

echo "==> Backing up database '${DB_NAME:-employee_management}'..."
docker compose exec -T mysql \
  mysqldump \
    --single-transaction \
    --routines \
    --triggers \
    --no-tablespaces \
    -u"${DB_USERNAME}" \
    -p"${DB_PASSWORD}" \
    "${DB_NAME:-employee_management}" \
  | gzip > "${OUT_FILE}"

chmod 600 "${OUT_FILE}"
echo "==> Backup saved: ${OUT_FILE} ($(du -h "${OUT_FILE}" | cut -f1))"

echo "==> Removing backups older than ${RETENTION_DAYS} days..."
find "${BACKUP_DIR}" -name "aurevia-*.sql.gz" -type f -mtime +"${RETENTION_DAYS}" -delete

echo "Backup completed."
