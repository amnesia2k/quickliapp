#!/bin/bash
set -e

# Colors
GREEN="\033[0;32m"
YELLOW="\033[1;33m"
RED="\033[0;31m"
NC="\033[0m"

echo -e "${YELLOW}🔍 Checking Docker installation...${NC}"
if ! command -v docker &> /dev/null
then
    echo -e "${RED}❌ Docker not found. Cannot start operation without Docker.${NC}"
    exit 1
fi

echo -e "${YELLOW}🔍 Checking Docker Compose installation...${NC}"
if ! command -v docker-compose &> /dev/null
then
    echo -e "${RED}❌ Docker Compose not found. Cannot start operation without Docker Compose.${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Docker and Docker Compose are installed.${NC}"

MONITORING_DIR="monitoring"
COMPOSE_FILE="$MONITORING_DIR/docker-compose-monit.yml"

if [ ! -f "$COMPOSE_FILE" ]; then
    echo -e "${RED}❌ docker-compose-monit.yml not found at $COMPOSE_FILE${NC}"
    exit 1
fi

echo -e "${YELLOW}🧹 Stopping any running monitoring stack...${NC}"
docker-compose -f "$COMPOSE_FILE" down || true

echo -e "${YELLOW}🚀 Starting monitoring stack...${NC}"
docker-compose -f "$COMPOSE_FILE" up -d --build

echo -e "${YELLOW}⌛ Waiting for containers to start...${NC}"
sleep 5

echo -e "${YELLOW}📋 Checking running containers...${NC}"
docker ps --filter "name=prometheus" --filter "name=grafana"

PROM_STATUS=$(docker ps --filter "name=prometheus" --format "{{.Status}}")
GRAF_STATUS=$(docker ps --filter "name=grafana" --format "{{.Status}}")

if [[ -z "$PROM_STATUS" ]]; then
    echo -e "${RED}❌ Prometheus container is not running.${NC}"
else
    echo -e "${GREEN}✅ Prometheus is running.${NC}"
fi

if [[ -z "$GRAF_STATUS" ]]; then
    echo -e "${RED}❌ Grafana container is not running.${NC}"
else
    echo -e "${GREEN}✅ Grafana is running.${NC}"
fi

echo -e "\n${GREEN}🎉 Monitoring stack is ready!${NC}"
echo -e "${YELLOW}Prometheus:${NC}  http://localhost:9090"
echo -e "${YELLOW}Grafana:${NC}     http://localhost:3000 (default login: admin / admin)"
echo -e "\n${YELLOW}To restart monitoring:${NC}"
echo -e "  docker-compose -f $COMPOSE_FILE down && docker-compose -f $COMPOSE_FILE up -d\n"
