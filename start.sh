#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
PORT="${PORT:-3456}"
echo "Iniciando ProspeQUIÃO CRM em http://127.0.0.1:$PORT"
node server.js
