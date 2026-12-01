#!/usr/bin/env bash
# Builds the site Vercel serves (Vercel's root directory is this folder):
#   /           the Green Feet app (the Expo app in ../app, exported for the web)
#   /classic/   the original web prototype, kept for the firmware installer at /classic/admin
#   /firmware/  stick firmware files, at the absolute path the installer expects
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"

(cd "$here/../app" && npm ci --no-audit --no-fund && EXPO_OFFLINE=1 npx expo export -p web --output-dir "$here/dist")
(cd "$here" && npx vite build --base=/classic/ --outDir dist/classic --emptyOutDir)
cp -R "$here/public/firmware" "$here/dist/firmware"
cp "$here/public/icon.svg" "$here/dist/icon.svg"
echo "Built: $(ls "$here/dist")"
