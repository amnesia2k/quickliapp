#!/bin/bash

# Exit script on error
set -e

# Move to the application directory
# cd /production/api

# Update the environment variables
# echo "$PRODUCTION_ENV" > .env.production

# Deploy changes without stopping the entire application
# docker-compose pull

# cat .env

docker build -t api.quickliapp:latest . && docker-compose up -d
# # Restart Nginx only if it's running
# if [ "$(docker ps -q -f name=nginx)" ]; then
#     docker-compose exec nginx service nginx restart
#     echo "Nginx restarted."
# else
#     echo "Nginx is not running. No action taken."
# fi