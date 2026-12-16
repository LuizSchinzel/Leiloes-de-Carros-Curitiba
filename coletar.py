#!/usr/bin/env python3
"""
Busca lotes de leilão de veículos com pátio em Curitiba e Região Metropolitana.

Abre cada site num navegador real (Chromium via Playwright), roda o coletor do
site (coletores.js) dentro da própria página e junta tudo em:

  saida/lotes.html  -> tabela pesquisável (abre no navegador, funciona offline)
  saida/lotes.csv   -> para Excel / Google Sheets
  saida/lotes.json  -> dados brutos

Uso:
  python coletar.py                 # todos os leiloeiros
  python coletar.py copart vip      # só alguns
  python coletar.py --visivel       # mostra a janela do navegador (ajuda se algum site bloquear)
  python coletar.py --todas-cidades # não filtra pela RMC
"""
import argparse
import csv
import json
import sys
import time
import unicodedata
from datetime import datetime
from pathlib import Path

AQUI = Path(__file__).resolve().parent
SAIDA = AQUI / "saida"
COLETORES_JS = AQUI / "coletores.js"
MODELO_HTML = AQUI / "modelo.html"
HISTORICO = SAIDA / "historico.json"

SITES = ["kuss", "vardana", "favareto", "pacto", "copart", "kronberg", "vip"]

RMC = {
    "CURITIBA", "SAO JOSE DOS PINHAIS", "COLOMBO", "PINHAIS", "ARAUCARIA", "CAMPO LARGO",
    "ALMIRANTE TAMANDARE", "PIRAQUARA", "FAZENDA RIO GRANDE", "CAMPINA GRANDE DO SUL",
    "QUATRO BARRAS", "CAMPO MAGRO", "MANDIRITUBA", "CONTENDA", "BALSA NOVA", "LAPA",
    "RIO BRANCO DO SUL", "ITAPERUCU", "BOCAIUVA DO SUL", "TUNAS DO PARANA", "ADRIANOPOLIS",
    "CERRO AZUL", "DOUTOR ULYSSES", "QUITANDINHA", "AGUDOS DO SUL", "TIJUCAS DO SUL", "PIEN",
    "CAMPO DO TENENTE", "RIO NEGRO",
}

CAMPOS = [
    "leiloeiro", "lote", "titulo", "ano", "combustivel", "cor", "km", "condicao",
    "cidade", "uf", "patio", "data_leilao", "valor", "valor_tipo", "valor_mercado",
    "comitente", "url", "edital_url", "foto", "novo", "visto_desde",
]


def sem_acento(s: str) -> str:
    s = unicodedata.normalize("NFD", s or "")
    return "".join(c for c in s if unicodedata.category(c) != "Mn").upper().strip()


def eh_rmc(cidade: str) -> bool:
    c = sem_acento(cidade)
    for suf in (" - PR", "/PR", "-PR"):
        if c.endswith(suf):
            c = c[: -len(suf)].strip()
    return c in RMC


def coletar_site(contexto, js: str, site: str, log) -> list:
    pagina = contexto.new_page()
    try:
        # Descobre a URL de partida pelo próprio coletores.js
        pagina.goto("about:blank")
        pagina.add_script_tag(content=js)
        url = pagina.evaluate(f"COLETORES['{site}'].url")
        nome = pagina.evaluate(f"COLETORES['{site}'].nome")
        log(f"→ {nome}: abrindo {url}")
        pagina.goto(url, wait_until="domcontentloaded", timeout=60_000)
        # dá tempo para desafios anti-robô (Cloudflare/Incapsula) terminarem
        try:
            pagina.wait_for_load_state("networkidle", timeout=15_000)
        except Exception:
            pass
        time.sleep(2)
        pagina.add_script_tag(content=js)
        lotes = pagina.evaluate(f"COLETORES['{site}'].coletar()")
        log(f"  {nome}: {len(lotes)} lotes encontrados")
        return lotes
    finally:
        pagina.close()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("sites", nargs="*", help=f"quais sites coletar (padrão: todos): {', '.join(SITES)}")
    ap.add_argument("--visivel", action="store_true", help="abre o navegador com janela visível")
    ap.add_argument("--todas-cidades", action="store_true", help="não filtra por Curitiba/RMC")
    args = ap.parse_args()

    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        sys.exit("Falta o Playwright. Rode:\n  pip install playwright\n  python -m playwright install chromium")

    sites = args.sites or SITES
    invalidos = [s for s in sites if s not in SITES]
    if invalidos:
        sys.exit(f"Site(s) desconhecido(s): {invalidos}. Opções: {SITES}")

    js = COLETORES_JS.read_text(encoding="utf-8")
    SAIDA.mkdir(exist_ok=True)
    log = lambda m: print(m, flush=True)

    todos, erros = [], {}
    with sync_playwright() as p:
        contexto = p.chromium.launch_persistent_context(
            str(AQUI / ".perfil-navegador"),
            headless=not args.visivel,
            locale="pt-BR",
            viewport={"width": 1280, "height": 900},
            user_agent=None,
        )
        for site in sites:
            try:
                todos.extend(coletar_site(contexto, js, site, log))
            except Exception as e:  # um site com problema não derruba os outros
                erros[site] = str(e).splitlines()[0][:300]
                log(f"  ✗ {site}: {erros[site]}")
        contexto.close()

    gerar_saida(todos, erros, sites, args.todas_cidades, log)


def gerar_saida(todos, erros, sites, todas_cidades=False, log=print):
    SAIDA.mkdir(exist_ok=True)
    if not todas_cidades:
        antes = len(todos)
        todos = [l for l in todos if eh_rmc(l.get("cidade", ""))]
        log(f"Filtro Curitiba+RMC: {len(todos)} de {antes} lotes")

    # Marca lotes novos desde a última coleta
    hist = json.loads(HISTORICO.read_text(encoding="utf-8")) if HISTORICO.exists() else {}
    agora = datetime.now().strftime("%Y-%m-%d %H:%M")
    primeira_vez = not hist
    for l in todos:
        chave = l.get("url") or f'{l.get("leiloeiro")}|{l.get("lote")}|{l.get("titulo")}'
        l["novo"] = (chave not in hist) and not primeira_vez
        l["visto_desde"] = hist.setdefault(chave, agora)
    HISTORICO.write_text(json.dumps(hist, ensure_ascii=False, indent=0), encoding="utf-8")

    meta = {"gerado_em": agora, "total": len(todos), "erros": erros, "sites": sites}
    (SAIDA / "lotes.json").write_text(
        json.dumps({"meta": meta, "lotes": todos}, ensure_ascii=False, indent=1), encoding="utf-8"
    )
    with open(SAIDA / "lotes.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=CAMPOS, extrasaction="ignore", delimiter=";")
        w.writeheader()
        w.writerows(todos)

    modelo = MODELO_HTML.read_text(encoding="utf-8")
    dados = json.dumps({"meta": meta, "lotes": todos}, ensure_ascii=False).replace("</", "<\\/")
    (SAIDA / "lotes.html").write_text(modelo.replace("/*__DADOS__*/null", dados), encoding="utf-8")

    log(f"\nPronto: {len(todos)} lotes → {SAIDA / 'lotes.html'}")
    if erros:
        log(f"Sites com erro: {', '.join(erros)} (tente de novo com --visivel)")


if __name__ == "__main__":
    main()
