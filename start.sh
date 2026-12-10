#!/bin/sh
# A to Z: start the website.  Usage:  ./start.sh
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 18 or newer is needed. Install it from https://nodejs.org and run this again."
  exit 1
fi
exec node server.js "$@"
