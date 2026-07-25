#!/usr/bin/env bash
set -euo pipefail

git init
git branch -M main
git add .
git commit -m "feat: establish BLIP v0.2 foundation"

echo
echo "Local Git repository created."
echo "Next:"
echo "1. Create an empty GitHub repository named blip"
echo "2. Run:"
echo "   git remote add origin git@github.com:YOUR_USERNAME/blip.git"
echo "   git push -u origin main"
