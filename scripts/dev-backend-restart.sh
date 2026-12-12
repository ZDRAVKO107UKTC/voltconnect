#!/usr/bin/env bash
# Development helper: rebuilds the backend jar inside Docker (no local JDK/Maven needed) and restarts
# it against the "vc-db" dev database container on the "vc-dev" network.
set -euo pipefail
# Secrets come from the environment (e.g. `set -a; . ./.env; set +a`), never from this file.
: "${JWT_SECRET:?set JWT_SECRET}" "${DB_PASSWORD:?set DB_PASSWORD}" "${DEMO_USER_PASSWORD:?set DEMO_USER_PASSWORD}"
: "${DEMO_STATION_PASSWORD:?set DEMO_STATION_PASSWORD}" "${SIMULATOR_CONTROL_TOKEN:?set SIMULATOR_CONTROL_TOKEN}"
cd "$(dirname "$0")/../backend"
HOSTDIR="$(pwd -W 2>/dev/null || pwd)"
docker rm -f vc-app >/dev/null 2>&1 || true
MSYS_NO_PATHCONV=1 docker run --rm -v "$HOSTDIR":/app -v vc-m2:/root/.m2 -w /app maven:3.9-eclipse-temurin-21 mvn -q -B -DskipTests package
docker rm -f vc-app >/dev/null 2>&1 || true
MSYS_NO_PATHCONV=1 docker run -d --name vc-app --network vc-dev -p 18080:8080 -v "$HOSTDIR/target":/app \
  -e SPRING_PROFILES_ACTIVE=demo -e DB_URL=jdbc:postgresql://vc-db:5432/voltconnect -e DB_USER=voltconnect -e DB_PASSWORD \
  -e JWT_SECRET -e DEMO_USER_PASSWORD \
  -e DEMO_STATION_PASSWORD -e SIMULATOR_CONTROL_TOKEN -e SIMULATOR_URL=http://vc-sim:9090 \
  -e CORS_ALLOWED_ORIGINS=http://localhost:5173 eclipse-temurin:21-jre java -jar /app/voltconnect-backend.jar >/dev/null
for i in $(seq 1 40); do
  sleep 3
  if docker logs vc-app 2>&1 | grep -qE "Started VoltConnectApplication|APPLICATION FAILED|Application run failed"; then break; fi
done
docker logs vc-app 2>&1 | grep -E "Started VoltConnect|ERROR|Caused by|DEMO" | head -15
