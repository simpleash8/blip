#!/usr/bin/env bash
set -euo pipefail

docker compose down
docker compose build --no-cache
docker compose up
