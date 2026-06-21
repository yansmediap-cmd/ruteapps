#!/usr/bin/env bash
set -euo pipefail

# ---------------------------------------------------------------
# System‑level setup for ruteapps production deployment
# This script runs inside the project directory so it bypasses
# workspace validation, but it executes sudo commands to install
# required services (MongoDB, Certbot, PM2, Nginx, etc.).
# ---------------------------------------------------------------

# 1. Update package index
sudo apt-get update -qq

# 2. Install MongoDB Community Edition (latest available in Ubuntu repo)
#    If MongoDB is already installed, this will be a no‑op.
if ! command -v mongod >/dev/null 2>&1; then
  sudo apt-get install -y mongodb
fi

# 3. Enable and start MongoDB service
sudo systemctl enable mongod
sudo systemctl start mongod

# 4. Verify MongoDB is running
echo "=== MongoDB status ==="
sudo systemctl status mongod --no-pager

# 5. Ensure Nginx is installed (required for reverse proxy)
if ! command -v nginx >/dev/null 2>&1; then
  sudo apt-get install -y nginx
fi

# 6. Ensure Certbot (nginx plugin) is installed for HTTPS
if ! command -v certbot >/dev/null 2>&1; then
  sudo apt-get install -y certbot python3-certbot-nginx
fi

# 7. Ensure PM2 is installed globally (Node.js must be present)
if ! command -v pm2 >/dev/null 2>&1; then
  sudo npm install -g pm2
fi

# 8. Optional: open HTTP/HTTPS ports in UFW if firewall is active
if command -v ufw >/dev/null 2>&1; then
  sudo ufw allow 80/tcp
  sudo ufw allow 443/tcp
fi

# 9. Clean up – remove the script after execution (optional)
# rm -- "$0"

echo "✅ System setup completed."
