#!/bin/zsh
cd -- "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if [[ -s "$HOME/.nvm/nvm.sh" ]]; then
  source "$HOME/.nvm/nvm.sh"
fi
if ! command -v node >/dev/null || ! node -e 'require("node:sqlite")' >/dev/null 2>&1; then
  echo "请先安装 Node.js 22.13 或更高版本。"
  exit 1
fi
if [[ ! -f dist/index.html ]]; then
  npm run build || exit 1
fi
exec node server/index.js --open
