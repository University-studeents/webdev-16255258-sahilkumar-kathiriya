#!/bin/bash
# A to Z: double-click this file to start the website on this Mac.
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo
  echo "  Node.js is not installed on this computer yet. It is free and takes two minutes:"
  echo "    1. Go to https://nodejs.org"
  echo "    2. Download the LTS version and install it"
  echo "    3. Double-click this file again"
  echo
  open https://nodejs.org
  read -n 1 -s -r -p "  Press any key to close this window."
  exit 1
fi
node server.js --open
echo
echo "  The site has stopped. Double-click start.command to run it again."
read -n 1 -s -r -p "  Press any key to close this window."
