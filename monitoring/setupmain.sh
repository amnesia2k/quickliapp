#!/bin/bash
set -e  # Exit immediately on error

echo "🚀 Starting full environment setup..."

# -------------------------------------------------------------------
# Update & upgrade system
# -------------------------------------------------------------------
echo "🔄 Updating system packages..."
sudo apt update -y && sudo apt upgrade -y

# Install dependencies (including unzip, required for bun)
echo "📦 Installing dependencies..."
sudo apt install -y curl gnupg build-essential ca-certificates unzip


# -------------------------------------------------------------------
# Install Node.js (LTS) and npm
# -------------------------------------------------------------------
echo "🟢 Installing Node.js (latest LTS)..."
curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
sudo apt install -y nodejs

echo "✅ Node.js version: $(node -v)"
echo "✅ npm version: $(npm -v)"

# -------------------------------------------------------------------
# Install PM2 globally
# -------------------------------------------------------------------
echo "⚙️ Installing PM2 globally..."
sudo npm install -g pm2
echo "✅ PM2 version: $(pm2 -v)"

# -------------------------------------------------------------------
# Install Yarn globally
# -------------------------------------------------------------------
echo "🧶 Installing Yarn globally..."
sudo npm install -g yarn
echo "✅ Yarn version: $(yarn -v)"

# -------------------------------------------------------------------
# Install Bun runtime
# -------------------------------------------------------------------
echo "🍞 Installing Bun..."
curl -fsSL https://bun.sh/install | bash

# Load Bun into current shell (for immediate use)
if [ -f "$HOME/.bashrc" ]; then
  source "$HOME/.bashrc"
elif [ -f "$HOME/.zshrc" ]; then
  source "$HOME/.zshrc"
fi

echo "✅ Bun version: $(bun -v)"

# -------------------------------------------------------------------
# Final verification
# -------------------------------------------------------------------
echo ""
echo "🎯 Setup complete! Installed versions:"
echo "Node.js: $(node -v)"
echo "npm:     $(npm -v)"
echo "PM2:     $(pm2 -v)"
echo "Yarn:    $(yarn -v)"
echo "Bun:     $(bun -v)"
echo ""
echo "✅ All tools installed successfully!"
