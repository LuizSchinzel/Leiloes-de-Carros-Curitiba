# Busca em leilões de veículos — pátios em Curitiba e RMC

Coleta os lotes abertos de 7 leiloeiros, mantém só os que estão em pátios de
Curitiba e Região Metropolitana e gera uma tabela pesquisável.

| Leiloeiro | Como os dados são lidos | Pátio(s) |
|---|---|---|
| Claudio Kuss | Página "relação em lista" de cada leilão | CIC, Curitiba |
| Vardana | Relação de lotes de cada leilão + PDF do edital | CIC, Curitiba |
| Favareto | Página do edital de cada leilão (tabela de lotes) | Sítio Cercado, Curitiba |
| Pacto | API de busca do site, filtrada por PR → cidades da RMC | São José dos Pinhais, Piraquara |
| Copart | API de busca do site, pátio 53 ("Curitiba") | São José dos Pinhais |
| Kronberg (Kron Leilões) | API pública da plataforma Superbid, loja 16180 | vários; filtra RMC pela cidade do bem |
| VIP Leilões | Pesquisa do site filtrada por cidade (Curitiba, SJP, Colombo…) | vários na RMC |

## Como usar

Precisa de Python 3.9+ instalado.

**Windows:** dê dois cliques em `executar.bat`. Na primeira vez ele instala o
Playwright e o Chromium (uns 150 MB). No fim abre `saida\lotes.html`.

**Linha de comando (qualquer sistema):**

```bash
pip install -r requirements.txt
python -m playwright install chromium
python coletar.py                  # todos os leiloeiros
python coletar.py copart pacto     # só alguns (kuss, vardana, favareto, pacto, copart, kronberg, vip)
python coletar.py --visivel        # mostra o navegador (use se algum site bloquear)
python coletar.py --todas-cidades  # não filtra pela RMC
```

Leva de 1 a 3 minutos. Resultado em `saida/`:

- `lotes.html` — tabela com busca livre (marca, modelo, comitente, condição),
  filtros de cidade, ano, faixa de valor, leiloeiro, "esconder sucata" e
  "só novos" (lotes que apareceram desde a coleta anterior). Clique no cabeçalho
  para ordenar. Links para o lote e para o edital quando o site publica.
- `lotes.csv` — abre no Excel (separador `;`).
- `lotes.json` — dados brutos.

## Observações

- Copart e VIP têm proteção anti-robô (Incapsula / Cloudflare). Por isso a coleta
  usa um navegador real e roda dentro da página do site. Se algum falhar, rode
  de novo com `--visivel`.
- Valores: cada site mostra uma coisa (lance atual, lance mínimo, lance
  sugerido). A coluna "Valor" diz qual é. Kuss e Favareto só mostram lance
  perto do pregão.
- Editais: Vardana (PDF por leilão), Pacto (PDF quando publicado), Kronberg
  (anexos do lote) e Favareto (página "edital") têm link. Kuss e VIP não
  publicam edital por lote de forma estruturada.
- Os sites mudam de layout de tempos em tempos. Se um leiloeiro parar de
  retornar lotes, o ajuste fica em `coletores.js` (um bloco por site).
- Use com moderação (por exemplo 1 vez ao dia) e respeite os termos de uso de
  cada site.

## Versão web (GitHub, coleta diária automática)

1. Crie um repositório no GitHub e envie esta pasta inteira (incluindo `.github/`).
2. No repositório: **Settings → Pages → Source: GitHub Actions**.
3. Aba **Actions → "Coleta diária de leilões" → Run workflow** para a primeira coleta.
4. A tabela fica em https://luizschinzel.github.io/Leiloes-de-Carros-Curitiba/ e é atualizada
   todo dia às 7h. Em repositório gratuito, o Pages exige repositório público.
5. Se Copart ou VIP falharem no servidor (bloqueio anti-robô), a página mostra
   "falharam: …" no topo; os demais sites continuam aparecendo.
