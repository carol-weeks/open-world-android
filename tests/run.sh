#!/usr/bin/env bash
# Primary owners: Carol Weeks and Joshua Hildebrand
# Play the game in a hidden browser. Nothing appears on screen and nothing is heard.
cd "$(dirname "$0")/.."
unset DISPLAY WAYLAND_DISPLAY
exec nix-shell -p python3Packages.playwright playwright-driver.browsers --run "
  export PLAYWRIGHT_BROWSERS_PATH=\$(nix-build '<nixpkgs>' -A playwright-driver.browsers --no-out-link)
  export PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=true
  python3 ${1:-tests/test_game.py} $2"
