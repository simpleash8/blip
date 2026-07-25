#!/usr/bin/env bash
set -euo pipefail

echo "This removes the local Docker database volume."
read -r -p "Continue? [y/N] " answer

if [[ "${answer}" == "y" || "${answer}" == "Y" ]]; then
  docker compose down -v
  docker compose up --build
else
  echo "Cancelled."
fi
