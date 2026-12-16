#!/usr/bin/env bash
# Atalho para macOS/Linux: instala o que falta (1a vez) e roda a coleta.
cd "$(dirname "$0")"
python3 -c "import playwright" 2>/dev/null || {
  python3 -m pip install -r requirements.txt && python3 -m playwright install chromium
}
python3 coletar.py "$@"
