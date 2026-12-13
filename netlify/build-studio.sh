#!/usr/bin/env bash
# Netlify build step: builds the Sanity Studio (sanity/) into ./studio, so it is served at
# haleystaack.com/studio. Dependencies are installed in a temporary copy so node_modules never
# ends up inside the published site.
set -euo pipefail

SITE="$(pwd)"
WORK="$(mktemp -d)"

cp -R "$SITE/sanity/." "$WORK/"
rm -rf "$WORK/node_modules" "$WORK/dist"
cd "$WORK"
npm ci --no-audit --no-fund
rm -rf "$SITE/studio"
npx sanity build "$SITE/studio" --yes
