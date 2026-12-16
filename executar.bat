@echo off
REM Atalho para Windows: instala o que falta (1a vez) e roda a coleta.
cd /d "%~dp0"
python -c "import playwright" 2>NUL || (
  echo Instalando Playwright...
  python -m pip install -r requirements.txt
  python -m playwright install chromium
)
python coletar.py %*
start "" "saida\lotes.html"
pause
