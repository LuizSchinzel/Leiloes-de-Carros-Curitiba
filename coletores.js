// Coletores de lotes de leilão de veículos — Curitiba e Região Metropolitana.
// Cada coletor roda DENTRO da página do próprio leiloeiro (mesma origem), num
// navegador real. Isso evita bloqueios anti-robô (Cloudflare/Incapsula) e usa
// os mesmos endpoints que o site usa.
//
// Uso: abrir COLETORES[id].url no navegador e executar `await COLETORES[id].coletar()`.
// Retorno: lista de lotes no formato comum (ver `lote()` abaixo).

var RMC = [
  'CURITIBA', 'SAO JOSE DOS PINHAIS', 'COLOMBO', 'PINHAIS', 'ARAUCARIA', 'CAMPO LARGO',
  'ALMIRANTE TAMANDARE', 'PIRAQUARA', 'FAZENDA RIO GRANDE', 'CAMPINA GRANDE DO SUL',
  'QUATRO BARRAS', 'CAMPO MAGRO', 'MANDIRITUBA', 'CONTENDA', 'BALSA NOVA', 'LAPA',
  'RIO BRANCO DO SUL', 'ITAPERUCU', 'BOCAIUVA DO SUL', 'TUNAS DO PARANA', 'ADRIANOPOLIS',
  'CERRO AZUL', 'DOUTOR ULYSSES', 'QUITANDINHA', 'AGUDOS DO SUL', 'TIJUCAS DO SUL', 'PIEN',
  'CAMPO DO TENENTE', 'RIO NEGRO'
];

function semAcento(s) {
  return (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
}
function ehRMC(cidade) {
  var c = semAcento(cidade).replace(/\s*[-\/]\s*PR$/, '').trim();
  return RMC.indexOf(c) >= 0;
}
function num(s) {
  if (s == null || s === '') return null;
  if (typeof s === 'number') return s;
  var t = String(s).replace(/[^\d,.-]/g, '');
  if (!t) return null;
  if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.');
  var n = parseFloat(t);
  return isNaN(n) ? null : n;
}
function txt(el) { return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; }
async function html(url, opts) {
  var r = await fetch(url, opts);
  if (!r.ok) throw new Error(url + ' -> HTTP ' + r.status);
  return new DOMParser().parseFromString(await r.text(), 'text/html');
}
function abs(u) { try { return u ? new URL(u, location.href).href : ''; } catch (e) { return u || ''; } }
function lote(o) {
  return Object.assign({
    leiloeiro: '', lote: '', titulo: '', ano: '', combustivel: '', cor: '', km: null,
    condicao: '', cidade: '', uf: 'PR', patio: '', data_leilao: '', valor: null,
    valor_tipo: '', valor_mercado: null, comitente: '', url: '', edital_url: '', foto: ''
  }, o);
}

var COLETORES = {};

// ---------------------------------------------------------------- Claudio Kuss
COLETORES.kuss = {
  nome: 'Claudio Kuss',
  url: 'https://www.claudiokussleiloes.com.br/',
  coletar: async function () {
    var home = await html('/');
    var ids = [];
    home.querySelectorAll('a[href*="relacao-foto/"]').forEach(function (a) {
      var m = a.getAttribute('href').match(/relacao-foto\/(\d+)/);
      if (m && ids.indexOf(m[1]) < 0) ids.push(m[1]);
    });
    var out = [];
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i];
      var d = await html('/relacao-lista/' + id);
      var data = (d.body.textContent.match(/(\d{2}\/\d{2}\/\d{4})/) || [])[1] || '';
      d.querySelectorAll('tr.clickable-row').forEach(function (tr) {
        var td = tr.querySelectorAll('td');
        if (td.length < 4) return;
        var badge = txt(td[1].querySelector('.badge'));
        var titulo = txt(td[1]).replace(badge, '').trim();
        var seq = ((tr.getAttribute('data-href') || '').match(/openWindow\('(\d+)'\)/) || [])[1];
        out.push(lote({
          leiloeiro: 'Claudio Kuss', lote: txt(td[0]) || seq || '', titulo: titulo,
          combustivel: txt(td[2]), ano: txt(td[3]), condicao: badge,
          cidade: 'Curitiba', patio: 'Rua João Lunardelli, 2095 - CIC', data_leilao: data,
          valor: num(txt(td[5])), valor_tipo: 'Último lance',
          url: abs(seq ? '/lance/' + id + '/' + seq : '/relacao-foto/' + id)
        }));
      });
    }
    return out;
  }
};

// ---------------------------------------------------------------- Vardana
COLETORES.vardana = {
  nome: 'Vardana',
  url: 'https://www.vardanaleiloes.com.br/vardana/',
  coletar: async function () {
    var home = await html('/vardana/');
    var ids = [];
    home.querySelectorAll('a[href*="veiculos.php?lei="]').forEach(function (a) {
      var m = a.getAttribute('href').match(/lei=(\d+)/);
      if (m && ids.indexOf(m[1]) < 0) ids.push(m[1]);
    });
    var out = [];
    for (var i = 0; i < ids.length; i++) {
      var base = '/vardana/veiculos.php?lei=' + ids[i];
      var d = await html(base);
      var data = txt(d.querySelector('.b-items__aside-sell-img h3'));
      var edital = d.querySelector('a[href*="EDITAL"], a[href$=".pdf"]');
      var editalUrl = edital ? new URL(edital.getAttribute('href'), location.origin + '/vardana/').href : '';
      d.querySelectorAll('.box_veiculos').forEach(function (b) {
        var h2 = b.querySelector('h2 .label');
        if (!h2) return;
        var campos = {};
        b.querySelectorAll('.b-items__cars-one-info-title').forEach(function (s) {
          var k = s.textContent.split(':')[0].trim().toLowerCase();
          campos[k] = txt(s.querySelector('b'));
        });
        var img = b.querySelector('img');
        var valor = (b.textContent.match(/Lance sugerido:\s*([\d.,]+)/) || [])[1];
        var ow = (b.innerHTML.match(/openWindow\((\d+),\s*(\d+),\s*(\d+)\)/) || []);
        out.push(lote({
          leiloeiro: 'Vardana', lote: txt(h2).replace(/Lote\s*/i, ''),
          titulo: txt(b.querySelector('h2 a b')), ano: campos['ano'] || '',
          combustivel: campos['combustível'] || '', cor: campos['cor'] || '',
          condicao: campos['obs'] || '', cidade: 'Curitiba',
          patio: 'Rua Cyro Correia Pereira, 1223 - CIC', data_leilao: data,
          valor: num(valor), valor_tipo: 'Lance sugerido',
          url: location.origin + base + (ow[3] ? '#lote-' + ow[2] : ''), edital_url: editalUrl,
          foto: img ? new URL(img.getAttribute('src'), location.origin + '/vardana/').href : ''
        }));
      });
    }
    return out;
  }
};

// ---------------------------------------------------------------- Favareto
COLETORES.favareto = {
  nome: 'Favareto',
  url: 'https://www.favaretoleiloes.com.br/',
  coletar: async function () {
    var home = await html('/');
    var ids = [];
    home.querySelectorAll('a[href*="edital/"]').forEach(function (a) {
      var m = a.getAttribute('href').match(/edital\/(\d+)/);
      if (m && ids.indexOf(m[1]) < 0) ids.push(m[1]);
    });
    var out = [];
    for (var i = 0; i < ids.length; i++) {
      var pag = '/edital/' + ids[i] + '/';
      var d = await html(pag);
      var data = (d.body.textContent.match(/(\d{2}\/\d{2}\/\d{4})/) || [])[1] || '';
      var comitente = '';
      d.querySelectorAll('tr').forEach(function (tr) {
        if (tr.cells.length < 8) {
          var t = txt(tr);
          if (t && tr.cells.length <= 2) comitente = t;
          return;
        }
        if (/Descrição/.test(tr.textContent)) return;
        var c = tr.cells;
        var desc = txt(c[1]);
        var partes = desc.split(',').map(function (s) { return s.trim(); });
        out.push(lote({
          leiloeiro: 'Favareto', lote: txt(c[0]), titulo: partes[0] || desc,
          ano: partes[1] || '', cor: partes[2] || '', combustivel: partes[3] || '',
          condicao: [txt(c[2]), txt(c[3])].filter(Boolean).join(' · '),
          cidade: 'Curitiba', patio: 'Rua Eduardo Pinto da Rocha, 4545 - Sítio Cercado',
          data_leilao: data, valor: num(txt(c[6])), valor_tipo: 'Lance atual',
          comitente: comitente, url: location.origin + pag, edital_url: location.origin + pag
        }));
      });
    }
    return out;
  }
};

// ---------------------------------------------------------------- Pacto
// Usa a mesma API de busca do site (nst.pactoleiloes.com.br/v1/lote/busca-elastic),
// filtrando lotes no PR; depois mantém só cidades da RMC.
COLETORES.pacto = {
  nome: 'Pacto',
  url: 'https://www.pactoleiloes.com.br/leilao/parana/curitiba/',
  coletar: async function () {
    // Editais: vêm na lista de leilões embutida no HTML (window.__INITIAL_STATE__).
    var editais = {};
    try {
      var d = await html('/leilao/parana/curitiba/');
      var s = Array.prototype.find.call(d.scripts, function (x) {
        return x.textContent.indexOf('window.__INITIAL_STATE__') === 0;
      });
      if (s) {
        var w = {};
        new Function('window', s.textContent.replace(/;?\s*document\.currentScript\.remove\(\)\s*;?\s*$/, ''))(w);
        ((w.__INITIAL_STATE__.leiloesSite || {}).leiloes || []).forEach(function (l) { editais[l.uid] = l.editalUrl; });
      }
    } catch (e) { /* segue sem editais */ }

    var out = [], vistos = {}, tam = 100;
    for (var from = 0; from < 5000; from += tam) {
      var r = await fetch('https://nst.pactoleiloes.com.br/v1/lote/busca-elastic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          from: from, size: tam,
          requisicoesBusca: [{ campo: 'localizacao.estado', tipo: 'exata', label: 'Localização', valor: 'PR',
            range: { min: 0, max: 0 }, itensSelecionadosMultiplaEscolha: [], itensSelecionadosMarca: [] }],
          listaOrdenacao: [{ campo: 'dataFim', tipoCampo: 'long', tipoOrdenacao: 'asc' }]
        })
      });
      var lotes = await r.json();
      if (!Array.isArray(lotes)) lotes = lotes.lotes || lotes.itens || [];
      lotes.forEach(function (l) {
        if (vistos[l.id]) return; vistos[l.id] = 1;
        var v = l.veiculo || {}, val = l.valor || {}, lei = l.leilao || {}, loc = l.localizacao || {};
        if (/im[oó]v/i.test(lei.tipoBem || '') || /im[oó]v/i.test(l.tipo || '')) return;
        var lance = val.lance && val.lance.valor;
        out.push(lote({
          leiloeiro: 'Pacto', lote: l.numero, titulo: l.nome,
          ano: [v.anoFabricacao, v.anoModelo].filter(Boolean).join('/'),
          cor: v.cor || '', km: v.km || null,
          condicao: [v.retomada, l.tipo].filter(Boolean).join(' · '),
          cidade: loc.cidade || '', uf: loc.estado || 'PR', patio: loc.nome || '',
          data_leilao: lei.data || '',
          valor: lance || val.minimo || null, valor_tipo: lance ? 'Lance atual' : 'Lance mínimo',
          valor_mercado: v.valorMercado || null,
          comitente: (l.comitente || {}).nome || '',
          url: 'https://www.pactoleiloes.com.br/lote/' + l.id + '/',
          edital_url: editais[lei.id] || '',
          foto: (l.fotosUrls || [])[0] || ''
        }));
      });
      if (lotes.length < tam) break;
    }
    return out;
  }
};

// ---------------------------------------------------------------- Copart
COLETORES.copart = {
  nome: 'Copart',
  url: 'https://www.copart.com.br/locations/pr-53',
  coletar: async function () {
    var out = [], vistos = {}, pagina = 0, total = Infinity, tam = 100;
    while (pagina * tam < total && pagina < 40) {
      var body = 'query=*&filter%5BMISC%5D=physical_yard_number%3A53' +
        '&sort=auction_date_utc%20asc&page=' + pagina + '&size=' + tam + '&start=' + (pagina * tam);
      var r = await fetch('/public/lots/search', {
        method: 'POST', body: body,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      });
      var j = await r.json();
      var res = j.data.results;
      total = res.totalElements;
      if (!res.content.length) break;
      res.content.forEach(function (l) {
        if (vistos[l.ln]) return; vistos[l.ln] = 1;
        out.push(lote({
          leiloeiro: 'Copart', lote: l.lotNumberStr,
          titulo: [l.mkn, l.lm, l.eng].filter(Boolean).join(' '),
          ano: [l.manufactureYear, l.lcy].filter(Boolean).join('/'),
          condicao: [l.vehicleType, l.damageClassification, l.lossType, l.dd].filter(function (x) {
            return x && !/N[ÃA]O APLIC/i.test(x);
          }).join(' · '),
          cidade: 'São José dos Pinhais', patio: 'Copart Curitiba - Estrada da Roseira, 6725',
          data_leilao: l.ad || '', valor: l.hb || null, valor_tipo: 'Lance atual',
          valor_mercado: num(l.la), comitente: l.sellerName || '',
          url: 'https://www.copart.com.br/lot/' + l.ln, foto: l.tims || ''
        }));
      });
      pagina++;
    }
    return out;
  }
};

// ---------------------------------------------------------------- Kronberg (Kron Leilões / plataforma Superbid)
COLETORES.kronberg = {
  nome: 'Kronberg',
  url: 'https://www.kronleiloes.com.br/categorias/carros-motos',
  coletar: async function () {
    var tipos = ['carros-motos', 'caminhoes-onibus'];
    var out = [], vistos = {};
    for (var t = 0; t < tipos.length; t++) {
      for (var p = 1; p <= 20; p++) {
        var u = 'https://offer-query.superbid.net/offers/?filter=product.productType.description:' + tipos[t] +
          ';stores.id:16180&locale=pt_BR&orderBy=endDate:asc&pageNumber=' + p +
          '&pageSize=100&portalId=[2,15]&requestOrigin=store&searchType=opened&timeZoneId=America%2FSao_Paulo';
        var r = await fetch(u);
        if (!r.ok) break;
        var j = await r.json();
        var ofs = j.offers || [];
        ofs.forEach(function (o) {
          if (vistos[o.id]) return; vistos[o.id] = 1;
          var pr = o.product || {}, loc = pr.location || {};
          var cidade = (loc.city || '').replace(/\s*-\s*[A-Z]{2}$/, '');
          var desc = (pr.detailedDescription || '').replace(/<[^>]+>/g, ' ');
          var ano = (pr.shortDesc + ' ' + desc).match(/(\d{4})\s*\/\s*(\d{4})/);
          var anexo = (pr.attachments || []).find(function (a) { return /pdf/i.test(a.contentType || ''); });
          var slug = (pr.shortDesc || 'lote').normalize('NFD').replace(/[̀-ͯ]/g, '')
            .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
          out.push(lote({
            leiloeiro: 'Kronberg', lote: o.lotNumber, titulo: pr.shortDesc || '',
            ano: ano ? ano[1] + '/' + ano[2] : '',
            condicao: (o.auction && o.auction.subMarketplaces || []).map(function (s) { return s.subMarketplaceDesc; }).join(', '),
            cidade: cidade, uf: (loc.city || '').slice(-2) || '',
            patio: (desc.match(/(?:depositad[oa]|localizad[oa]|encontra[- ]se)[^.]{0,160}/i) || [''])[0].trim(),
            data_leilao: o.endDate || '', valor: o.price || null, valor_tipo: 'Lance atual/mínimo',
            comitente: (o.seller && o.seller.name) || '',
            url: 'https://www.kronleiloes.com.br/oferta/' + slug + '-' + o.id,
            edital_url: anexo ? anexo.link : '',
            foto: pr.thumbnailUrl || ''
          }));
        });
        if (ofs.length < 100) break;
      }
    }
    return out;
  }
};

// ---------------------------------------------------------------- VIP Leilões
COLETORES.vip = {
  nome: 'VIP Leilões',
  url: 'https://www.vipleiloes.com.br/pesquisa',
  coletar: async function () {
    var pagina = await html('/pesquisa');
    var form = Array.prototype.find.call(pagina.querySelectorAll('form'), function (f) {
      return (f.getAttribute('method') || '').toLowerCase() === 'post';
    });
    var cidades = Array.prototype.map.call(
      pagina.querySelectorAll('[name="Filtro.LocalCidade"] option'), function (o) { return o.value; }
    ).filter(function (c) { return c && ehRMC(c); });
    var out = [], vistos = {};
    for (var i = 0; i < cidades.length; i++) {
      for (var p = 1; p <= 30; p++) {
        var fd = new URLSearchParams();
        if (form) Array.prototype.forEach.call(form.elements, function (e) {
          if (e.name && (e.type !== 'checkbox' || e.checked)) fd.append(e.name, e.value || '');
        });
        fd.set('Filtro.Classificacao', ''); fd.set('Filtro.LocalEstadoId', 'PR');
        fd.set('Filtro.LocalCidade', cidades[i]);
        var d = await html('/pesquisa?SortOrder=DataInicio&pageNumber=' + p + '&handler=pesquisar', {
          method: 'POST', body: fd, headers: { 'X-Requested-With': 'XMLHttpRequest' }
        });
        var cards = d.querySelectorAll('.card-anuncio');
        var novos = 0;
        cards.forEach(function (c) {
          var a = c.querySelector('a[href*="/evento/anuncio/"]');
          if (!a) return;
          var href = a.getAttribute('href').split('?')[0];
          if (vistos[href]) return; vistos[href] = 1; novos++;
          var h3 = txt(c.querySelector('.anc-title h3'));
          var info = Array.prototype.map.call(c.querySelectorAll('.anc-info span'), txt);
          var ano = (h3.match(/\s-\s*(\d{0,4}\/\d{0,4})\s*$/) || [])[1] || '';
          var kmS = info.find(function (s) { return /km/i.test(s); });
          var local = txt(c.querySelector('.anc-local'));
          var img = c.querySelector('.crd-image img');
          out.push(lote({
            leiloeiro: 'VIP Leilões', lote: (local.match(/Lote:\s*(\S+)/) || [])[1] || '',
            titulo: ((info[0] || '') + ' ' + h3.replace(/\s-\s*\d{0,4}\/\d{0,4}\s*$/, '')).trim().toUpperCase(),
            ano: ano, km: kmS ? num(kmS) : null,
            condicao: txt(c.querySelector('.situacao')),
            cidade: cidades[i], uf: 'PR',
            data_leilao: (txt(c.querySelector('.anc-start')).replace(/In[ií]cio:\s*/i, '') + ' ' + txt(c.querySelector('.anc-hour'))).trim(),
            valor: num(txt(c.querySelector('.valor-atual'))), valor_tipo: 'Valor atual',
            url: location.origin + href, foto: img ? img.getAttribute('src') : ''
          }));
        });
        if (novos === 0 || !d.querySelector('.pagination .page-item:not(.disabled) a[data-ajax-url*="pageNumber=' + (p + 1) + '"]')) break;
      }
    }
    return out;
  }
};

if (typeof module !== 'undefined') module.exports = { COLETORES: COLETORES, RMC: RMC };
