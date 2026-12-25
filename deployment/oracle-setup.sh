#!/usr/bin/env bash
# ==============================================================================
# AUREVIA — Oracle Cloud Ubuntu VM Bootstrap Script
# Installs Docker Engine, Docker Compose plugin, Git, unzip, and firewall rules.
# Run on a fresh Ubuntu 22.04/24.04 Oracle Cloud Always Free VM:
#   chmod +x deployment/oracle-setup.sh
#   sudo ./deployment/oracle-setup.sh
# ==============================================================================
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "Please run this script with sudo: sudo $0"
  exit 1
fi

echo "==> Updating system packages..."
apt-get update -y
apt-get upgrade -y

echo "==> Installing base utilities..."
apt-get install -y --no-install-recommends \
  ca-certificates \
  curl \
  gnupg \
  git \
  unzip \
  ufw

echo "==> Installing Docker Engine & Docker Compose plugin..."
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
chmod a+r /etc/apt/keyrings/docker.gpg

ARCH="$(dpkg --print-architecture)"
CODENAME="$(. /etc/os-release && echo "${VERSION_CODENAME}")"
echo "deb [arch=${ARCH} signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu ${CODENAME} stable" \
  > /etc/apt/sources.list.d/docker.list

apt-get update -y
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

systemctl enable docker
systemctl start docker

# Add invoking sudo user to docker group if available
if [[ -n "${SUDO_USER:-}" && "${SUDO_USER}" != "root" ]]; then
  usermod -aG docker "${SUDO_USER}"
  echo "==> Added '${SUDO_USER}' to the docker group (log out and back in to apply)."
fi

echo "==> Configuring Oracle Ubuntu iptables / UFW for HTTP (80), HTTPS (443), and SSH (22)..."
# Oracle Ubuntu images include restrictive iptables rules by default; keep SSH open!
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

echo "==> Checking Docker installation..."
docker --version
docker compose version

echo ""
echo "Setup complete!"
echo "IMPORTANT:"
echo "1. Log out and reconnect via SSH so Docker group membership takes effect."
echo "2. In the OCI Console, also allow Ingress TCP 80 and 443 in your VCN Security List/NSG."
echo "3. Do NOT open port 3306 (MySQL) or 8080 publicly."
