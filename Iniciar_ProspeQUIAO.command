#!/bin/bash
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js não encontrado no seu Mac."
  echo "Instale em https://nodejs.org (versão LTS) e abra este arquivo novamente."
  read -p "Pressione Enter para sair..."
  exit 1
fi
PORT="${PORT:-3456}"
echo "Iniciando ProspeQUIÃO CRM em http://127.0.0.1:$PORT ..."
(sleep 1 && open "http://127.0.0.1:$PORT") &
node server.js
