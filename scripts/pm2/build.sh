#!/bin/bash


# ####### optional checks
# if [ "$(pwd)" != "api.quicklyapp.com" ]; then
#     # Check monitoring services
#     if ! docker compose -f monitoring/docker-compose-monit.yml ps | grep -qE "running|Up"; then
#         echo "Monitoring services are not running. Calling setupmonit.sh..."
#         ./scripts/pm2/setupmonit.sh
#     fi

#     # Check if redis is running in the root docker-compose.yml
#     if ! docker compose -f docker-compose.yml ps redis | grep -qE "running|Up"; then
#         echo "Redis is not running. Starting redis..."
#         docker compose -f docker-compose.yml up -d redis
#     fi
# fi


####### optional checks end 

# build.sh
# Runs on the remote server to install dependencies and reload the application via PM2.

# Exit script on error
set -e

# Load environment variables from .bashrc if it exists
export BUN_INSTALL="$HOME/.bun"
export PATH="$BUN_INSTALL/bin:$PATH"

# export NVM_DIR="$HOME/.nvm"
# [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
# nvm use 22

# The environment (e.g., 'production') is passed as the first argument
PM2_ENV=$1
# The PM2 App Name (e.g., 'api.quickliapp.com') is passed as the second argument
APP_NAME=$2 

# The third argument is ENV_VARS (required): copy it to .env file, or exit with error if not provided
# ENV_VARS=$3

# if [ -z "$ENV_VARS" ]; then
#     echo "Error: ENV_VARS argument (third parameter) is required but not provided."
#     exit 1
# else
#     echo "Writing provided ENV_VARS to .env file..."
#     echo "$ENV_VARS" > .env
# fi



echo "--- Starting deployment for environment: $PM2_ENV (App: $APP_NAME) ---"

# 1. Install dependencies using Bun
echo "Installing dependencies with Bun..."
# The --production flag is a safe default, though you can skip it for dev
# bun install # --production 
yarn # --production 

# 2. Check if the app is already running under PM2
# The APP_NAME is now passed in directly from the GitHub Action
if pm2 describe "$APP_NAME" > /dev/null 2>&1 && pm2 describe "$APP_NAME" | grep -q "online"; then
    # App is running: Use zero-downtime reload targeting the specific name
    echo "App is currently running. Performing zero-downtime PM2 reload..."
    # Reload using the explicit app name and the environment flag
    pm2 reload "$APP_NAME" --update-env
else
    # App is not running: Use start
    echo "App is not running. Starting PM2 process..."
    # The start command MUST use the ecosystem file to find the app config
    pm2 start ecosystem.config.js --only "$APP_NAME"
fi

pm2 save

echo "--- Deployment to $PM2_ENV complete! ---"
