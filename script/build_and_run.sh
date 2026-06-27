#!/usr/bin/env bash
set -euo pipefail

MODE="${1:-run}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_NAME="CiNENOX Studio Pro"
APP_BUNDLE="$ROOT_DIR/installers/mac/$APP_NAME.app"

pkill -x "$APP_NAME" >/dev/null 2>&1 || true
pkill -f "$ROOT_DIR/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron" >/dev/null 2>&1 || true

cd "$ROOT_DIR"
npm run build
npm run debug:cutx
npm run test:cme

launch_dev() {
  CINENOX_DEV=0 "$ROOT_DIR/node_modules/.bin/electron" "$ROOT_DIR" >/tmp/cinenox-studio-pro.log 2>&1 &
}

case "$MODE" in
  run)
    launch_dev
    ;;
  --debug|debug)
    lldb -- "$ROOT_DIR/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron" "$ROOT_DIR"
    ;;
  --logs|logs)
    launch_dev
    tail -f /tmp/cinenox-studio-pro.log
    ;;
  --telemetry|telemetry)
    launch_dev
    /usr/bin/log stream --info --style compact --predicate 'process == "Electron" OR process == "CiNENOX Studio Pro"'
    ;;
  --verify|verify)
    launch_dev
    sleep 3
    pgrep -f "$ROOT_DIR/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron" >/dev/null
    ;;
  --package|package)
    npm run dist:mac
    /usr/bin/open -n "$APP_BUNDLE"
    ;;
  *)
    echo "usage: $0 [run|--debug|--logs|--telemetry|--verify|--package]" >&2
    exit 2
    ;;
esac
