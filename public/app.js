(function () {
  'use strict';

  var STORAGE_KEY = 'jarvis-financas-v2';
  var HOJE_DIA = +new Date().getDate();
  var HOJE = (function () { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); })();
  var MES_ATUAL = HOJE.slice(0, 7);

  var CATS = [
    { id: 'moradia', nome: 'Moradia', cor: '#60A5FA', orc: 2900 },
    { id: 'alimentacao', nome: 'Alimentação', cor: '#34D399', orc: 1300 },
    { id: 'transporte', nome: 'Transporte', cor: '#FBBF24', orc: 650 },
    { id: 'saude', nome: 'Saúde', cor: '#F472B6', orc: 600 },
    { id: 'lazer', nome: 'Lazer', cor: '#A78BFA', orc: 450 },
    { id: 'educacao', nome: 'Educação', cor: '#22D3EE', orc: 500 },
    { id: 'assinaturas', nome: 'Assinaturas', cor: '#FB923C', orc: 250 },
    { id: 'outros', nome: 'Outros', cor: '#94A3B8', orc: 400 }
  ];
  var CAT = {}; CATS.forEach(function (c) { CAT[c.id] = c; });
  var TIPOS_REC = ['Salário', 'Décimo terceiro', 'Vale-refeição', 'Freelance', 'Vendas', 'Rendimentos', 'Aluguel recebido', 'Outros'];
  var CONTAS = ['Conta corrente', 'Santander', 'Bradesco', 'Nubank', 'Itaú', 'Banco do Brasil', 'Caixa', 'Inter', 'Cartão de crédito', 'Cartão de débito', 'Pix', 'Dinheiro', 'Vale-refeição', 'Vale RC', 'Outra'];
  var MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  var PERFIS = {
    conservador: { nome: 'Conservador', taxa: 0.09 },
    moderado: { nome: 'Moderado', taxa: 0.11 },
    arrojado: { nome: 'Arrojado', taxa: 0.13 }
  };
  var OPCOES = [
    { nome: 'Reserva de emergência', tipo: 'Tesouro Selic · CDB', desc: 'Primeiro passo: guarde de 6 a 12 meses do seu custo de vida em algo seguro e com resgate rápido.', n: 1, risco: 'Baixo', liq: 'Diária', p: 'conservador' },
    { nome: 'CDB, LCI e LCA', tipo: 'Renda fixa', desc: 'Títulos de bancos com garantia do FGC até R$ 250 mil por instituição. LCI e LCA são isentas de IR.', n: 1, risco: 'Baixo', liq: 'No vencimento', p: 'conservador' },
    { nome: 'Tesouro IPCA+', tipo: 'Tesouro Direto', desc: 'Protege seu dinheiro da inflação no longo prazo. Bom para aposentadoria e metas distantes.', n: 2, risco: 'Médio', liq: 'D+1 (com oscilação)', p: 'moderado' },
    { nome: 'Fundos imobiliários', tipo: 'FIIs · Bolsa', desc: 'Renda mensal vinda de aluguéis de imóveis comerciais, galpões e shoppings.', n: 2, risco: 'Médio', liq: 'D+2 (bolsa)', p: 'moderado' },
    { nome: 'ETFs e ações', tipo: 'Renda variável', desc: 'Fundos de índice e empresas da bolsa brasileira e americana. Para crescer patrimônio em 5 anos ou mais.', n: 3, risco: 'Alto', liq: 'D+2 (bolsa)', p: 'arrojado' },
    { nome: 'Previdência privada', tipo: 'PGBL · VGBL', desc: 'Investimento para aposentadoria com vantagem fiscal e planejamento sucessório.', n: 2, risco: 'Varia', liq: 'Longo prazo', p: 'moderado' }
  ];

  /* ---------- utilidades de data e formato ---------- */
  function mesesEntre(a, b) { return (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7)); }
  function somaRec(l) { return l.reduce(function (a, x) { return a + x.recebido; }, 0); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function addMeses(m, n) { var y = +m.slice(0, 4), mo = +m.slice(5, 7) - 1 + n; y += Math.floor(mo / 12); mo = ((mo % 12) + 12) % 12; return y + '-' + pad(mo + 1); }
  function diasNoMes(m) { return new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate(); }
  function nomeMes(m) { return MESES[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4); }
  function curtoMes(m) { return MESES[+m.slice(5, 7) - 1].slice(0, 3); }
  function dataNoMes(m, dia) { return m + '-' + pad(Math.min(Math.max(1, dia), diasNoMes(m))); }
  function dataPadrao(m) { return m === MES_ATUAL ? HOJE : dataNoMes(m, 1); }
  function fmt(v) { return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
  function dia(d) { return d.slice(8, 10) + '/' + d.slice(5, 7); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function parse(t) {
    var s = String(t == null ? '' : t).replace(/\s|R\$/g, '');
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    var n = parseFloat(s); return isNaN(n) ? 0 : Math.round(n * 100) / 100;
  }
  function soma(l) { return l.reduce(function (a, x) { return a + x.valor; }, 0); }
  function porData(a, b) { return a.data < b.data ? 1 : a.data > b.data ? -1 : 0; }

  /* ---------- dados de exemplo (6 meses até o mês atual) ---------- */
  function exemplo() {
    var d = vazio();
    var inicio = addMeses(MES_ATUAL, -5);
    function fixa(kind, desc, x, valor, diaV, ini) { d.fixas.push({ id: d.nextId++, kind: kind, desc: desc, cat: kind === 'desp' ? x : undefined, tipo: kind === 'rec' ? x : undefined, valor: valor, dia: diaV, inicio: ini || inicio, fim: null, pag: 'Conta corrente' }); }
    fixa('rec', 'Salário', 'Salário', 8500, 5);
    fixa('desp', 'Aluguel', 'moradia', 2100, 5);
    fixa('desp', 'Condomínio', 'moradia', 350, 10);
    fixa('desp', 'Internet e celular', 'moradia', 150, 15);
    fixa('desp', 'Plano de saúde', 'saude', 380, 2);
    fixa('desp', 'Academia', 'saude', 110, 8);
    fixa('desp', 'Curso de inglês', 'educacao', 450, 3, addMeses(inicio, 1));
    fixa('desp', 'Streaming e apps', 'assinaturas', 210, 1);
    var vari = [['Supermercado', 'alimentacao', 950, 'Débito'], ['Restaurantes e delivery', 'alimentacao', 420, 'Crédito'], ['Combustível', 'transporte', 400, 'Crédito'], ['Apps de transporte', 'transporte', 180, 'Crédito'], ['Conta de luz', 'moradia', 160, 'Boleto'], ['Cinema, bares e shows', 'lazer', 380, 'Crédito'], ['Farmácia', 'saude', 90, 'Débito'], ['Compras diversas', 'outros', 150, 'Pix']];
    var fator = [1.02, 0.95, 1.08, 0.97, 1.04, 1.1];
    for (var i = 0; i < 6; i++) {
      var m = addMeses(inicio, i), atual = m === MES_ATUAL, hojeDia = +HOJE.slice(8, 10);
      vari.forEach(function (v, j) {
        var diaL = 2 + j * 3; if (atual && diaL > hojeDia) return;
        var jit = 1 + (((i * 7 + j * 3) % 5) - 2) * 0.04;
        d.despesas.push({ id: d.nextId++, desc: v[0], cat: v[1], valor: Math.round(v[2] * fator[i] * jit), data: dataNoMes(m, diaL), pag: v[3] });
      });
      d.receitas.push({ id: d.nextId++, desc: 'Rendimento do CDB', tipo: 'Rendimentos', valor: 280 + i * 12, data: dataNoMes(m, 1) });
      if (i === 1 || i === 3 || i === 5) d.receitas.push({ id: d.nextId++, desc: 'Projeto freelance', tipo: 'Freelance', valor: i === 1 ? 1200 : 1800, data: dataNoMes(m, atual ? Math.min(8, hojeDia) : 8) });
      d.pagos[m] = d.fixas.filter(function (f) { return f.kind === 'desp' && (!atual || f.dia <= hojeDia); }).map(function (f) { return f.id; });
    }
    d.parcelas.push({ id: d.nextId++, desc: 'Notebook', total: 3600, n: 10, inicio: addMeses(MES_ATUAL, -3), pag: 'Cartão de crédito', cat: 'educacao' });
    d.parcelas.push({ id: d.nextId++, desc: 'Tênis de corrida', total: 450, n: 3, inicio: addMeses(MES_ATUAL, -1), pag: 'Cartão de crédito', cat: 'saude' });
    d.atrasadas.push({ id: d.nextId++, desc: 'Multa de trânsito', venc: dataNoMes(addMeses(MES_ATUAL, -2), 20), valor: 195.23, juros: 12.4, pago: false });
    return d;
  }
  function vazio() { return { receitas: [], despesas: [], fixas: [], parcelas: [], atrasadas: [], pagos: {}, recebidos: {}, nextId: 1 }; }
  function normalizar(d) { var v = vazio(); Object.keys(v).forEach(function (k) { if (d[k] == null) d[k] = v[k]; }); return d; }

  function carregar() {
    try {
      var d = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (d && Array.isArray(d.receitas) && Array.isArray(d.despesas) && Array.isArray(d.fixas)) return normalizar(d);
    } catch (e) { /* ignora */ }
    return exemplo();
  }
  var dados = carregar();
  var ui = { tab: 'dash', mes: MES_ATUAL, msg: '', simAporte: '1500', simAnos: '5', simPerfil: 'moderado', chat: [{ me: false, txt: 'Oi! Eu sou o Jarvis. Me conte seus gastos do jeito que você fala, como "gastei 45 no mercado", ou me pergunte como está o seu mês.' }] };
  var tema = (function () { try { return localStorage.getItem('jarvis-tema') || 'claro'; } catch (e) { return 'claro'; } })();
  document.documentElement.setAttribute('data-tema', tema);
  function salvar() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(dados)); } catch (e) { /* ignora */ } }

  /* ---------- cálculo por mês ---------- */
  function ativa(f, m) { return f.inicio <= m && (!f.fim || f.fim >= m); }
  function doMes(m) {
    var pagos = dados.pagos[m] || [], recs = dados.recebidos[m] || {};
    function padraoRecebido(diaF) { return m < MES_ATUAL || (m === MES_ATUAL && diaF <= HOJE_DIA); }
    var fixasMes = dados.fixas.filter(function (f) { return ativa(f, m); }).map(function (f) {
      var o = { id: 'f' + f.id, fid: f.id, desc: f.desc, cat: f.cat, tipo: f.tipo, valor: f.valor, data: dataNoMes(m, f.dia), fixa: true, kind: f.kind, pago: pagos.indexOf(f.id) >= 0, pag: f.pag || 'Conta corrente' };
      if (f.kind === 'rec') o.recebido = recs[f.id] != null ? recs[f.id] : (padraoRecebido(f.dia) ? f.valor : 0);
      return o;
    });
    var rec = dados.receitas.filter(function (r) { return r.data.slice(0, 7) === m; }).map(function (r) { var o = Object.assign({}, r); o.recebido = r.recebido != null ? r.recebido : r.valor; return o; })
      .concat(fixasMes.filter(function (f) { return f.kind === 'rec'; }));
    var fix = fixasMes.filter(function (f) { return f.kind === 'desp'; });
    var vari = dados.despesas.filter(function (x) { return x.data.slice(0, 7) === m; }).map(function (x) { var o = Object.assign({}, x); o.pago = x.pago !== false; return o; });
    var parc = dados.parcelas.map(function (p) {
      var i = mesesEntre(p.inicio, m) + 1; if (i < 1 || i > p.n) return null;
      return { id: 'p' + p.id, pid: p.id, desc: p.desc, cat: p.cat || 'outros', valor: Math.round(p.total / p.n * 100) / 100, total: p.total, i: i, n: p.n, inicio: p.inicio, parcela: true, data: dataNoMes(m, 10), pag: p.pag || 'Cartão de crédito', pago: pagos.indexOf('p' + p.id) >= 0 };
    }).filter(Boolean);
    var totRec = somaRec(rec), totPrev = soma(rec), totFix = soma(fix), totVar = soma(vari), totParc = soma(parc), totDesp = totFix + totVar + totParc, saldo = totRec - totDesp;
    return { m: m, rec: rec, fix: fix, vari: vari, parc: parc, desp: fix.concat(vari, parc), totRec: totRec, totPrev: totPrev, totFix: totFix, totVar: totVar, totParc: totParc, totDesp: totDesp, saldo: saldo,
      taxa: totRec ? Math.round(saldo / totRec * 100) : 0, temDados: rec.length + fix.length + vari.length + parc.length > 0 };
  }
  function porCategoria(lista, total) {
    return CATS.map(function (c) {
      var t = soma(lista.filter(function (d) { return d.cat === c.id; }));
      return { c: c, total: t, pct: total ? Math.round(t / total * 100) : 0, uso: t / c.orc };
    }).filter(function (r) { return r.total > 0; }).sort(function (a, b) { return b.total - a.total; });
  }

  /* ---------- pedaços de interface ---------- */
  var ICON = {
    dash: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z',
    down: 'M12 5v14M5 12l7 7 7-7',
    up: 'M12 19V5M5 12l7-7 7 7',
    fixo: 'M4 5h16v15H4zM4 10h16M9 3v4M15 3v4',
    vari: 'M5 7h14l-1.5 12h-11zM9 7V5a3 3 0 0 1 6 0v2',
    rel: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
    inv: 'M3 17l6-6 4 4 8-8M14 7h7v7',
    card: 'M3 6h18v12H3zM3 10h18M7 15h3', prev: 'M15 18l-6-6 6-6', next: 'M9 6l6 6-6 6', check: 'M5 12l5 5 9-10'
  };
  function svg(d, size, w) { return '<svg width="' + (size || 20) + '" height="' + (size || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>'; }
  function opts(list, sel) { return list.map(function (o) { var v = typeof o === 'string' ? o : o.id, l = typeof o === 'string' ? o : o.nome; return '<option value="' + v + '"' + (v === sel ? ' selected' : '') + '>' + l + '</option>'; }).join(''); }
  function msgBox() { return '<div class="msg" role="status">' + esc(ui.msg) + '</div>'; }
  function tagFixa(t) { return t.fixa ? ' <span class="pill">Fixa</span>' : ''; }

  function linha(t, k, acoes) {
    var rec = k === 'rec', cor = rec ? 'var(--posTx)' : 'var(--negTx)';
    var sub = rec ? t.tipo : CAT[t.cat].nome + (t.parcela ? ' · parcela ' + t.i + '/' + t.n : '') + (t.pag ? ' · ' + t.pag : '');
    var left = rec ? '<span class="i">' + svg(ICON.down, 18, 2.2) + '</span>'
      : '<span class="stripe" style="background:' + CAT[t.cat].cor + '"></span>';
    var btn = '';
    if (acoes) {
      if (t.fixa) btn = '<button class="del" title="Encerrar a partir deste mês" aria-label="Encerrar lançamento fixo" data-act="endfix" data-id="' + t.fid + '">×</button>';
      else btn = '<button class="del" aria-label="Remover lançamento" data-act="del" data-k="' + (rec ? 'receitas' : 'despesas') + '" data-id="' + t.id + '">×</button>';
    }
    return '<div class="tx">' + left + '<div class="t"><b>' + esc(t.desc) + tagFixa(t) + '</b><span>' + esc(sub) + ' · ' + dia(t.data) + '</span></div>' +
      '<div class="num" style="font-weight:700;color:' + cor + '">' + (acoes ? '' : rec ? '+ ' : '− ') + fmt(rec ? t.recebido : t.valor) + '</div>' + btn + '</div>';
  }

  function barrasMeses(lista, altura) {
    var max = Math.max.apply(null, lista.map(function (r) { return Math.max(r.totRec, r.totDesp); }).concat([1]));
    var bars = lista.map(function (r) {
      var hR = Math.round(r.totRec / max * altura), hF = Math.round(r.totFix / max * altura), hV = Math.round(r.totVar / max * altura), hP = Math.round(r.totParc / max * altura);
      return '<div class="m" title="' + nomeMes(r.m) + ': receitas ' + fmt(r.totRec) + ', fixos ' + fmt(r.totFix) + ', variáveis ' + fmt(r.totVar) + ', parcelas ' + fmt(r.totParc) + '">' +
        '<div style="height:' + hR + 'px;background:var(--pos)"></div>' +
        '<div class="stk"><div style="height:' + hP + 'px;background:var(--gold)"></div><div style="height:' + hV + 'px;background:var(--vari)"></div><div style="height:' + hF + 'px;background:var(--fix)"></div></div></div>';
    }).join('');
    return '<div class="chart" style="height:' + (altura + 20) + 'px">' + bars + '</div><div class="months">' + lista.map(function (r) { return '<div>' + curtoMes(r.m) + '</div>'; }).join('') + '</div>' +
      '<div class="leg"><span><span class="dot" style="background:var(--pos)"></span>Receitas</span><span><span class="dot" style="background:var(--fix)"></span>Gastos fixos</span><span><span class="dot" style="background:var(--vari)"></span>Gastos variáveis</span><span><span class="dot" style="background:var(--gold)"></span>Parcelas</span></div>';
  }

  function donut(cats, total) {
    var C = 2 * Math.PI * 70, acc = 0, segs = '';
    cats.forEach(function (r) {
      var len = r.total / total * C;
      segs += '<circle cx="90" cy="90" r="70" fill="none" stroke="' + r.c.cor + '" stroke-width="22" stroke-dasharray="' + Math.max(0, len - 2).toFixed(2) + ' ' + C.toFixed(2) + '" stroke-dashoffset="' + (-acc).toFixed(2) + '" transform="rotate(-90 90 90)"/>';
      acc += len;
    });
    var legend = cats.map(function (r) { return '<div class="legend"><span class="dot" style="background:' + r.c.cor + '"></span><span class="n">' + r.c.nome + '</span><span class="mut">' + r.pct + '%</span><span class="v num">' + fmt(r.total) + '</span></div>'; }).join('');
    return '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:24px"><div class="donut"><svg width="180" height="180" viewBox="0 0 180 180" role="img" aria-label="Gastos por categoria"><circle cx="90" cy="90" r="70" fill="none" style="stroke:var(--track)" stroke-width="22"/>' + segs + '</svg>' +
      '<div class="c"><div class="mut" style="font-size:12px">gasto total</div><div class="num" style="font-size:16px;font-weight:700">' + fmt(total) + '</div></div></div>' +
      '<div style="flex:1 1 220px;min-width:0;display:flex;flex-direction:column;gap:10px">' + (legend || '<p class="mut">Nenhum gasto neste mês.</p>') + '</div></div>';
  }

  function vazioCard(txt) { return '<p class="mut" style="margin:8px 0">' + txt + '</p>'; }

  /* ---------- telas ---------- */
  /* ---------- Jarvis: alertas e conversa ---------- */
  var LOGO = '<span class="logo"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 16l5-5 4 4 7-8"/></svg></span>';
  var CHAVES = [
    ['alimentacao', /mercado|supermerc|ifood|delivery|restaurante|lanche|padaria|almo[cç]o|jantar|comida|a[cç]ougue|feira|caf[eé]|pizza/],
    ['transporte', /uber|\b99\b|gasolina|combust|[oô]nibus|metr[oô]|estacionamento|ped[aá]gio|carro|moto|oficina/],
    ['saude', /farm[aá]cia|rem[eé]dio|m[eé]dico|consulta|dentista|exame|academia|hospital|plano de sa/],
    ['lazer', /cinema|\bbar\b|show|viagem|passeio|jogo|festa|ingresso|cerveja|balada/],
    ['educacao', /curso|livro|escola|faculdade|mensalidade|material/],
    ['assinaturas', /netflix|spotify|assinatura|streaming|prime|disney|youtube|icloud|app/],
    ['moradia', /aluguel|\bluz\b|energia|[aá]gua|\bg[aá]s\b|internet|condom[ií]nio|iptu|casa/]
  ];
  function adivinhaCat(t) { t = t.toLowerCase(); for (var i = 0; i < CHAVES.length; i++) if (CHAVES[i][1].test(t)) return CHAVES[i][0]; return 'outros'; }
  function primeiroNome() { return ''; }

  function alertas(k) {
    var out = [];
    if (ui.mes === MES_ATUAL) {
      k.fix.filter(function (f) { return !f.pago; }).forEach(function (f) {
        var dias = Math.round((new Date(f.data + 'T12:00') - new Date(HOJE + 'T12:00')) / 864e5);
        if (dias < 0) out.push({ cor: 'var(--fix)', ic: '!', t: f.desc + ' está atrasado', d: 'Venceu dia ' + dia(f.data) + ' · ' + fmt(f.valor) + '. Já pagou? Marque em Gastos fixos.', tab: 'fix' });
        else if (dias <= 5) out.push({ cor: 'var(--gold)', ic: dias === 0 ? '!' : dias, t: f.desc + (dias === 0 ? ' vence hoje' : ' vence em ' + dias + (dias === 1 ? ' dia' : ' dias')), d: fmt(f.valor) + ' · dia ' + dia(f.data), tab: 'fix' });
      });
    }
    porCategoria(k.desp, k.totDesp).filter(function (r) { return r.uso > 1; }).forEach(function (r) {
      out.push({ cor: 'var(--fix)', ic: '%', t: r.c.nome + ' passou do orçamento', d: 'Gastou ' + fmt(r.total) + ' de ' + fmt(r.c.orc) + ' (' + fmt(r.total - r.c.orc) + ' a mais).', tab: 'vari' });
    });
    var ant = [1, 2, 3].map(function (n) { return doMes(addMeses(ui.mes, -n)); });
    k.vari.forEach(function (x) {
      var hist = []; ant.forEach(function (r) { r.vari.forEach(function (y) { if (y.desc.toLowerCase() === x.desc.toLowerCase()) hist.push(y.valor); }); });
      if (hist.length >= 2) { var med = hist.reduce(function (a, b) { return a + b; }, 0) / hist.length; if (x.valor > med * 1.6) out.push({ cor: 'var(--gold)', ic: '↑', t: x.desc + ' acima do normal', d: fmt(x.valor) + ' contra a média de ' + fmt(med) + ' nos últimos meses.', tab: 'vari' }); }
    });
    var atr = dados.atrasadas.filter(function (x) { return !x.pago; });
    if (atr.length) out.unshift({ cor: 'var(--fix)', ic: '!', t: atr.length + (atr.length === 1 ? ' conta atrasada' : ' contas atrasadas'), d: fmt(atr.reduce(function (a2, x) { return a2 + x.valor + x.juros; }, 0)) + ' com juros. Veja em Gastos fixos.', tab: 'fix' });
    var parcFim = k.parc.filter(function (x) { return x.i === x.n; });
    if (parcFim.length) out.push({ cor: 'var(--pos)', ic: '✓', t: 'Última parcela: ' + parcFim.map(function (x) { return x.desc; }).join(', '), d: 'No mês que vem sobram ' + fmt(soma(parcFim)) + ' a mais no seu orçamento.', tab: 'parc' });
    var assin = soma(k.desp.filter(function (x) { return x.cat === 'assinaturas'; }));
    if (assin > 0) out.push({ cor: '#FB923C', ic: '↻', t: 'Assinaturas: ' + fmt(assin) + ' por mês', d: 'São ' + fmt(assin * 12) + ' por ano. Vale revisar o que você não usa.', tab: 'fix' });
    if (k.totRec && k.saldo > 0) out.push({ cor: 'var(--pos)', ic: '✓', t: 'Sobraram ' + fmt(k.saldo) + ' este mês', d: 'Que tal separar uma parte para a reserva de emergência?', tab: 'inv' });
    return out.slice(0, 5);
  }

  function responder(q) {
    var t = q.toLowerCase().trim(), k = doMes(ui.mes), mesNome = MESES[+ui.mes.slice(5, 7) - 1].toLowerCase();
    var m = t.match(/(gastei|paguei|comprei|gasto de)\s*(?:r\$\s*)?([\d.,]+)\s*(?:reais|conto|pila)?\s*(?:no|na|nos|nas|em|com|de|do|da|pro|pra|para)?\s*(.*)$/);
    if (m) {
      var v = parse(m[2]); if (v <= 0) return 'Não entendi o valor. Tente assim: "gastei 45 no mercado".';
      var desc = (m[3] || 'Gasto').trim(); desc = desc.charAt(0).toUpperCase() + desc.slice(1);
      var cat = adivinhaCat(desc);
      dados.despesas.push({ id: dados.nextId++, desc: desc, cat: cat, valor: v, data: dataPadrao(ui.mes), pag: 'Pix' }); salvar();
      var tc = soma(doMes(ui.mes).vari.filter(function (x) { return x.cat === cat; }));
      return 'Anotado: ' + fmt(v) + ' em ' + CAT[cat].nome + ' (' + desc + '). Você já gastou ' + fmt(tc) + ' com ' + CAT[cat].nome.toLowerCase() + ' em ' + mesNome + '. Se a categoria estiver errada, ajuste em Gastos variáveis.';
    }
    m = t.match(/(recebi|ganhei|entrou|caiu)\s*(?:r\$\s*)?([\d.,]+)\s*(?:reais)?\s*(?:de|do|da|com|no|na)?\s*(.*)$/);
    if (m) {
      var vr = parse(m[2]); if (vr <= 0) return 'Não entendi o valor. Tente assim: "recebi 500 de freela".';
      var dr = (m[3] || 'Entrada').trim(); dr = dr.charAt(0).toUpperCase() + dr.slice(1);
      var tipo = /sal[aá]rio/.test(dr.toLowerCase()) ? 'Salário' : /freela|projeto|servi/.test(dr.toLowerCase()) ? 'Freelance' : /rendiment|juros|dividend/.test(dr.toLowerCase()) ? 'Rendimentos' : /venda|vendi/.test(dr.toLowerCase()) ? 'Vendas' : 'Outros';
      dados.receitas.push({ id: dados.nextId++, desc: dr, tipo: tipo, valor: vr, data: dataPadrao(ui.mes) }); salvar();
      return 'Boa! Lancei ' + fmt(vr) + ' como receita (' + tipo + '). Entradas de ' + mesNome + ': ' + fmt(doMes(ui.mes).totRec) + '.';
    }
    if (/sobr|saldo|quanto (eu )?tenho|como (estou|est[aá])/.test(t)) return 'Em ' + mesNome + ' entraram ' + fmt(k.totRec) + ' e saíram ' + fmt(k.totDesp) + ' (' + fmt(k.totFix) + ' de fixos e ' + fmt(k.totVar) + ' de variáveis). Sobra: ' + fmt(k.saldo) + ', ou ' + k.taxa + '% da renda.';
    var pc = t.match(/posso gastar\s*(?:r\$\s*)?([\d.,]+)/);
    if (pc) {
      var vp = parse(pc[1]), pend = soma(k.fix.filter(function (f) { return !f.pago; })), livre = k.saldo;
      if (vp <= livre - Math.max(0, k.totRec * 0.1)) return 'Pode, sim. Depois de todos os fixos (ainda faltam ' + fmt(pend) + ' a pagar) sobram ' + fmt(livre) + '. Gastando ' + fmt(vp) + ', ainda ficam ' + fmt(livre - vp) + '.';
      if (vp <= livre) return 'Dá, mas fica apertado: sobram ' + fmt(livre) + ' no mês e você ficaria com só ' + fmt(livre - vp) + ', menos de 10% da renda guardada.';
      return 'Melhor não agora. A sobra prevista do mês é ' + fmt(livre) + ', menor que ' + fmt(vp) + '.';
    }
    if (/fix|conta|vence|vencimento|pagar|boleto/.test(t)) {
      var pen = k.desp.filter(function (f) { return !f.pago; });
      if (!pen.length) return 'Tudo pago em ' + mesNome + ': ' + k.desp.length + ' contas, somando ' + fmt(k.totDesp) + '.';
      return (pen.length === 1 ? 'Falta 1 conta, de ' : 'Faltam ' + pen.length + ' contas, somando ') + fmt(soma(pen)) + ':\n' + pen.map(function (f) { return '• ' + f.desc + ': ' + fmt(f.valor) + ' (dia ' + dia(f.data) + ')'; }).join('\n');
    }
    var catQ = null; CATS.forEach(function (c) { if (t.indexOf(c.nome.toLowerCase().slice(0, 5)) >= 0) catQ = c; });
    if (!catQ && /gastei com|gasto com|gastos com/.test(t)) catQ = CAT[adivinhaCat(t.split(/com/).pop())];
    if (catQ) { var lc = k.desp.filter(function (x) { return x.cat === catQ.id; }); return 'Com ' + catQ.nome.toLowerCase() + ' você gastou ' + fmt(soma(lc)) + ' em ' + mesNome + ', em ' + lc.length + ' lançamentos. O orçamento é ' + fmt(catQ.orc) + '.'; }
    if (/mais|maior|onde/.test(t)) { var top = porCategoria(k.desp, k.totDesp).slice(0, 3); return top.length ? 'Onde mais vai seu dinheiro em ' + mesNome + ':\n' + top.map(function (r, i) { return (i + 1) + '. ' + r.c.nome + ': ' + fmt(r.total) + ' (' + r.pct + '%)'; }).join('\n') : 'Ainda não há gastos neste mês.'; }
    if (/invest|aplicar|guardar|render/.test(t)) return 'Com a sobra de ' + fmt(Math.max(0, k.saldo)) + ', minha sugestão é 40% na reserva de emergência, 35% em renda fixa e 25% em renda variável. Veja as opções e o simulador em Investimentos.';
    return 'Posso lançar gastos e receitas e responder sobre o seu mês. Experimente:\n• "gastei 45 no mercado"\n• "recebi 500 de freela"\n• "quanto sobrou?"\n• "quais contas faltam pagar?"\n• "posso gastar 300?"';
  }

  function viewDash(k) {
    var hist = []; for (var i = 5; i >= 0; i--) hist.push(doMes(addMeses(ui.mes, -i)));
    var comDados = hist.filter(function (r) { return r.temDados; });
    var media = comDados.length ? comDados.reduce(function (a, r) { return a + r.saldo; }, 0) / comDados.length : 0;
    var cats = porCategoria(k.desp, k.totDesp);
    var mesNome = MESES[+ui.mes.slice(5, 7) - 1].toLowerCase();
    var h = +new Date().getHours(), saud = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    var frase = !k.temDados ? 'Vamos começar? Lance seu salário e seus gastos fixos, ou me conte um gasto aqui embaixo.'
      : k.saldo >= 0 ? 'Em ' + mesNome + ' entrou ' + fmt(k.totRec) + ', saiu ' + fmt(k.totDesp) + ' e <em>sobraram ' + fmt(k.saldo) + '</em>.'
      : 'Em ' + mesNome + ' você gastou <em style="color:var(--fix)">' + fmt(-k.saldo) + ' a mais</em> do que recebeu.';
    var pend = k.desp.filter(function (f) { return !f.pago; });
    var al = alertas(k);
    var msgs = ui.chat.map(function (c) { return '<div class="bub' + (c.me ? ' me' : '') + '">' + esc(c.txt).replace(/\n/g, '<br>') + '</div>'; }).join('');
    var sugs = ['Quanto sobrou?', 'O que falta pagar?', 'Onde gastei mais?', 'Posso gastar 300?', 'Gastei 45 no mercado'];
    var recentes = k.rec.map(function (r) { return { t: r, k: 'rec' }; }).concat(k.desp.map(function (d) { return { t: d, k: 'desp' }; }))
      .sort(function (a, b) { return porData(a.t, b.t); }).slice(0, 6).map(function (x) { return linha(x.t, x.k, false); }).join('');

    return '<div class="stack">' +
      '<section class="hero"><div class="lbl" style="font-size:14px">' + saud + '</div><p class="frase">' + frase + '</p>' +
        '<div class="stats">' +
          '<div class="st"><div class="lbl sm">Recebido</div><div class="num" style="color:var(--pos)">' + fmt(k.totRec) + '</div>' + (k.totPrev > k.totRec ? '<div class="lbl" style="font-size:12px;margin-top:2px">de ' + fmt(k.totPrev) + ' previsto</div>' : '') + '</div>' +
          '<div class="st"><div class="lbl sm">Gastos fixos</div><div class="num">' + fmt(k.totFix) + '</div><div class="lbl" style="font-size:12px;margin-top:2px">' + (pend.length ? pend.length + ' contas a pagar no mês' : 'tudo pago') + '</div></div>' +
          '<div class="st"><div class="lbl sm">Gastos variáveis</div><div class="num">' + fmt(k.totVar) + '</div></div>' +
          '<div class="st"><div class="lbl sm">Cartão e parcelas</div><div class="num">' + fmt(k.totParc) + '</div></div>' +
          '<div class="st"><div class="lbl sm">Guardado</div><div class="num" style="color:var(--gold)">' + k.taxa + '%</div></div>' +
        '</div></section>' +
      '<div class="grid g2">' +
        '<section class="card chat"><div class="chat-h"><span class="avatar">J</span><div><b>Converse com o Jarvis</b><small>pergunte ou lance um gasto com suas palavras</small></div></div>' +
          '<div class="msgs" id="msgs" aria-live="polite">' + msgs + '</div>' +
          '<div class="sugs">' + sugs.map(function (s) { return '<button data-act="ask" data-q="' + esc(s) + '">' + esc(s) + '</button>'; }).join('') + '</div>' +
          '<form class="chatbar" data-form="chat" autocomplete="off"><input name="q" aria-label="Mensagem para o Jarvis" placeholder="Ex.: gastei 45 no mercado"><button type="submit" aria-label="Enviar">' + svg('M5 12h14M13 6l6 6-6 6', 20, 2.4) + '</button></form>' +
        '</section>' +
        '<section class="card" style="gap:10px"><h2 style="margin-bottom:4px">Jarvis avisa</h2>' +
          (al.length ? al.map(function (a) { return '<button class="al" data-act="tab" data-tab="' + a.tab + '" style="border:0;text-align:left;width:100%"><span class="ic" style="background:' + a.cor + '">' + esc(a.ic) + '</span><div><b>' + esc(a.t) + '</b><span>' + esc(a.d) + '</span></div></button>'; }).join('') : vazioCard('Nada para se preocupar por enquanto.')) +
        '</section>' +
      '</div>' +
      '<div class="grid g2">' +
        '<section class="card"><h2>Para onde vai seu dinheiro</h2>' + donut(cats, k.totDesp) + '</section>' +
        '<section class="card"><h2>Últimos 6 meses</h2>' + barrasMeses(hist, 170) +
          '<div style="font-size:14px;color:var(--tx2)">Média de sobra: <strong class="num" style="color:var(--tx)">' + fmt(media) + '</strong> por mês</div></section>' +
      '</div>' +
      '<section class="card"><h2>Resumo por conta / banco</h2>' + resumoContas(k) + '</section>' +
      '<section class="card" style="gap:4px"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px"><h2>Últimos lançamentos</h2><button class="btn ghost" style="height:38px" data-act="tab" data-tab="rel">Ver relatórios</button></div>' + (recentes || vazioCard('Nenhum lançamento neste mês.')) + '</section>' +
    '</div>';
  }

  function contaSel(nome, sel) { return '<label class="fld">Conta / Banco<select name="' + nome + '">' + opts(CONTAS, sel || CONTAS[0]) + '</select></label>'; }
  function statusPill(txt, tipo) { var c = tipo === 'ok' ? 'var(--posTx)' : tipo === 'parc' ? 'var(--goldTx)' : 'var(--negTx)'; return '<span class="pill" style="color:' + c + '">' + txt + '</span>'; }
  function btnPago(id, kind, pago, desc) { return '<button class="paid' + (pago ? ' on' : '') + '" data-act="pago" data-kind="' + kind + '" data-id="' + id + '" aria-pressed="' + pago + '" aria-label="Marcar ' + esc(desc) + ' como ' + (pago ? 'pendente' : 'pago') + '">' + (pago ? svg(ICON.check, 18, 2.6) : '') + '</button>'; }

  function viewRec(k) {
    var porTipo = TIPOS_REC.map(function (t) { var l = k.rec.filter(function (r) { return r.tipo === t; }); return { t: t, total: somaRec(l), prev: soma(l) }; })
      .filter(function (x) { return x.prev > 0 || x.total > 0; }).sort(function (a, b) { return b.prev - a.prev; });
    var lista = k.rec.slice().sort(porData).map(function (r) {
      var st = r.recebido >= r.valor && r.valor > 0 ? statusPill('Recebido', 'ok') : r.recebido > 0 ? statusPill('Parcial', 'parc') : statusPill('Pendente');
      var del = r.fixa ? '<button class="del" title="Encerrar a partir deste mês" aria-label="Encerrar receita fixa" data-act="endfix" data-id="' + r.fid + '">×</button>'
        : '<button class="del" aria-label="Remover receita" data-act="del" data-k="receitas" data-id="' + r.id + '">×</button>';
      return '<div class="tx"><span class="i">' + svg(ICON.down, 18, 2.2) + '</span><div class="t"><b>' + esc(r.desc) + tagFixa(r) + st + '</b><span>' + esc(r.tipo) + ' · ' + esc(r.pag || '') + ' · ' + dia(r.data) + '</span></div>' +
        '<button class="lnk num" style="text-align:right;color:var(--posTx)" data-act="receber" data-id="' + (r.fixa ? r.fid : r.id) + '" data-fixa="' + (r.fixa ? 1 : 0) + '" title="Informar quanto foi recebido">' + fmt(r.recebido) + '<br><span class="mut" style="font:500 12px Inter,sans-serif">de ' + fmt(r.valor) + '</span></button>' + del + '</div>';
    }).join('');
    return '<div class="stack">' +
      '<section class="card"><h2>Lançar receita</h2><form class="form" data-form="rec" autocomplete="off">' +
        '<label class="fld wide">Descrição<input name="desc" type="text" placeholder="Ex.: Salário, 13º, vale-refeição" required></label>' +
        '<label class="fld">Tipo<select name="tipo">' + opts(TIPOS_REC, 'Salário') + '</select></label>' +
        '<label class="fld">Valor previsto (R$)<input name="valor" type="text" inputmode="decimal" placeholder="0,00" required></label>' +
        '<label class="fld">Valor recebido (R$)<input name="recebido" type="text" inputmode="decimal" placeholder="igual ao previsto"></label>' +
        contaSel('pag', 'Conta corrente') +
        '<label class="fld">Data<input name="data" type="date" value="' + dataPadrao(ui.mes) + '"></label>' +
        '<label class="chk"><input type="checkbox" name="fixa"> Repetir todo mês</label>' +
        '<button class="btn" type="submit">Adicionar receita</button></form>' + msgBox() +
        '<div class="note">Deixe "recebido" em branco se já caiu o valor todo. Toque no valor de uma receita da lista para dizer quanto realmente entrou.</div></section>' +
      '<div class="grid g4">' +
        '<div class="card kpi"><div class="lbl">Previsto no mês</div><div class="big">' + fmt(k.totPrev) + '</div></div>' +
        '<div class="card kpi"><div class="lbl">Recebido</div><div class="big" style="color:var(--posTx)">' + fmt(k.totRec) + '</div></div>' +
        '<div class="card kpi"><div class="lbl">Falta receber</div><div class="big" style="color:var(--goldTx)">' + fmt(Math.max(0, k.totPrev - k.totRec)) + '</div></div>' +
      '</div>' +
      '<div class="grid g2">' +
        '<section class="card"><h2>De onde vem o dinheiro</h2>' +
          (porTipo.length ? porTipo.map(function (x) { return '<div style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between;font-size:14px;gap:8px"><span style="color:var(--tx2)">' + x.t + '</span><span class="num"><strong>' + fmt(x.total) + '</strong> <span class="mut">/ ' + fmt(x.prev) + '</span></span></div><div class="bar"><div style="width:' + (x.prev ? Math.min(100, Math.round(x.total / x.prev * 100)) : 0) + '%;background:var(--pos)"></div></div></div>'; }).join('') : vazioCard('Nenhuma receita neste mês.')) +
        '</section>' +
        '<section class="card" style="gap:4px"><h2 style="margin-bottom:10px">Receitas de ' + nomeMes(ui.mes) + '</h2>' + (lista || vazioCard('Nenhuma receita neste mês.')) + '</section>' +
      '</div></div>';
  }

  function viewFix(k) {
    var pagos = k.fix.filter(function (f) { return f.pago; });
    var comp = k.totRec ? Math.round(k.totFix / k.totRec * 100) : 0;
    var lista = k.fix.slice().sort(function (a, b) { return a.data < b.data ? -1 : 1; }).map(function (f) {
      return '<div class="tx">' + btnPago(f.fid, 'fixa', f.pago, f.desc) +
        '<span class="stripe" style="background:' + CAT[f.cat].cor + '"></span>' +
        '<div class="t"><b>' + esc(f.desc) + '</b><span>' + CAT[f.cat].nome + ' · ' + esc(f.pag || '') + ' · vence ' + dia(f.data) + ' · ' + (f.pago ? 'pago' : 'a pagar') + '</span></div>' +
        '<button class="lnk num" style="font-weight:700;color:var(--fixTx)" data-act="editfix" data-id="' + f.fid + '" title="Editar valor e vencimento">' + fmt(f.valor) + '</button>' +
        '<button class="del" title="Encerrar a partir deste mês" aria-label="Encerrar gasto fixo" data-act="endfix" data-id="' + f.fid + '">×</button></div>';
    }).join('');
    var atr = dados.atrasadas, atrPend = atr.filter(function (a) { return !a.pago; });
    var listaAtr = atr.map(function (a) {
      return '<div class="tx">' + btnPago(a.id, 'atr', a.pago, a.desc) + '<div class="t"><b>' + esc(a.desc) + (a.pago ? statusPill('Quitada', 'ok') : statusPill('Pendente')) + '</b><span>Venceu ' + (a.venc ? dia(a.venc) + '/' + a.venc.slice(0, 4) : 'sem data') + ' · original ' + fmt(a.valor) + ' + juros ' + fmt(a.juros) + '</span></div>' +
        '<div class="num" style="font-weight:700;color:var(--negTx)">' + fmt(a.valor + a.juros) + '</div>' +
        '<button class="del" aria-label="Remover conta atrasada" data-act="del" data-k="atrasadas" data-id="' + a.id + '">×</button></div>';
    }).join('');
    return '<div class="stack">' +
      '<section class="card"><h2>Cadastrar gasto fixo</h2><form class="form" data-form="fix" autocomplete="off">' +
        '<label class="fld wide">Descrição<input name="desc" type="text" placeholder="Ex.: Aluguel, internet, escola" required></label>' +
        '<label class="fld">Categoria<select name="cat">' + opts(CATS, 'moradia') + '</select></label>' +
        '<label class="fld">Valor mensal (R$)<input name="valor" type="text" inputmode="decimal" placeholder="0,00" required></label>' +
        contaSel('pag', 'Conta corrente') +
        '<label class="fld">Dia do vencimento<input name="dia" type="number" min="1" max="31" value="10"></label>' +
        '<label class="fld">A partir de<input name="inicio" type="month" value="' + ui.mes + '"></label>' +
        '<button class="btn coral" type="submit">Adicionar gasto fixo</button></form>' + msgBox() +
        '<div class="note">Gastos fixos se repetem todo mês. Toque no valor para editar valor e vencimento. O × encerra o gasto a partir do mês aberto, sem apagar o histórico.</div></section>' +
      '<div class="grid g4">' +
        '<div class="card kpi"><div class="lbl">Total de fixos no mês</div><div class="big" style="color:var(--fixTx)">' + fmt(k.totFix) + '</div><div class="mut sm">' + k.fix.length + ' compromissos</div></div>' +
        '<div class="card kpi"><div class="lbl">Já pago</div><div class="big" style="color:var(--posTx)">' + fmt(soma(pagos)) + '</div><div class="mut sm">' + pagos.length + ' de ' + k.fix.length + '</div></div>' +
        '<div class="card kpi"><div class="lbl">A pagar</div><div class="big">' + fmt(k.totFix - soma(pagos)) + '</div><div class="mut sm">' + (k.fix.length - pagos.length) + ' pendentes</div></div>' +
        '<div class="card kpi"><div class="lbl">Comprometimento da renda</div><div class="big" style="color:' + (comp <= 50 ? 'var(--goldTx)' : 'var(--fixTx)') + '">' + comp + '%</div><div class="bar" style="height:6px;margin-top:6px"><div style="width:' + Math.min(100, comp) + '%;background:' + (comp <= 50 ? 'var(--gold)' : 'var(--fix)') + '"></div></div></div>' +
      '</div>' +
      '<section class="card" style="gap:4px"><h2 style="margin-bottom:6px">Gastos fixos de ' + nomeMes(ui.mes) + '</h2><div class="mut sm" style="margin-bottom:8px">Toque no quadrado para marcar como pago.</div>' + (lista || vazioCard('Nenhum gasto fixo cadastrado para este mês.')) + '</section>' +
      '<section class="card"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap"><h2>Contas atrasadas</h2><span class="sm" style="color:var(--negTx);font-weight:600">' + (atrPend.length ? fmt(atrPend.reduce(function (a, x) { return a + x.valor + x.juros; }, 0)) + ' em aberto' : 'nada em aberto') + '</span></div>' +
        '<form class="form" data-form="atr" autocomplete="off">' +
          '<label class="fld wide">Descrição<input name="desc" type="text" placeholder="Ex.: Condomínio atrasado" required></label>' +
          '<label class="fld">Vencimento original<input name="venc" type="date"></label>' +
          '<label class="fld">Valor original (R$)<input name="valor" type="text" inputmode="decimal" placeholder="0,00" required></label>' +
          '<label class="fld">Juros / multa (R$)<input name="juros" type="text" inputmode="decimal" placeholder="0,00"></label>' +
          '<button class="btn ghost" style="height:48px;flex:1 1 170px;align-self:auto" type="submit">Adicionar conta atrasada</button></form>' +
        (listaAtr ? '<div>' + listaAtr + '</div>' : '') +
        '<div class="note">Dívidas antigas ficam aqui até serem quitadas e não entram no saldo do mês.</div></section>' +
    '</div>';
  }

  function viewVar(k) {
    var cats = porCategoria(k.vari, k.totVar);
    var todas = porCategoria(k.desp, k.totDesp);
    var totOrc = CATS.reduce(function (a, c) { return a + c.orc; }, 0);
    var lista = k.vari.slice().sort(porData).map(function (d) {
      return '<div class="tx">' + btnPago(d.id, 'var', d.pago, d.desc) + '<span class="stripe" style="background:' + CAT[d.cat].cor + '"></span>' +
        '<div class="t"><b>' + esc(d.desc) + '</b><span>' + CAT[d.cat].nome + ' · ' + esc(d.pag || '') + ' · ' + dia(d.data) + (d.pago ? '' : ' · a pagar') + '</span></div>' +
        '<div class="num" style="font-weight:700;color:var(--negTx)">' + fmt(d.valor) + '</div>' +
        '<button class="del" aria-label="Remover gasto" data-act="del" data-k="despesas" data-id="' + d.id + '">×</button></div>';
    }).join('');
    return '<div class="stack">' +
      '<section class="card"><h2>Lançar gasto variável</h2><form class="form" data-form="var" autocomplete="off">' +
        '<label class="fld wide">Descrição<input name="desc" type="text" placeholder="Ex.: Supermercado, luz, combustível" required></label>' +
        '<label class="fld">Categoria<select name="cat">' + opts(CATS, 'alimentacao') + '</select></label>' +
        '<label class="fld">Valor (R$)<input name="valor" type="text" inputmode="decimal" placeholder="0,00" required></label>' +
        '<label class="fld">Data<input name="data" type="date" value="' + dataPadrao(ui.mes) + '"></label>' +
        contaSel('pag', 'Conta corrente') +
        '<label class="chk"><input type="checkbox" name="pago" checked> Já pago</label>' +
        '<button class="btn coral" type="submit">Adicionar gasto</button></form>' + msgBox() + '</section>' +
      '<div class="grid g2">' +
        '<section class="card"><h2>Variáveis por categoria</h2>' + donut(cats, k.totVar) + '</section>' +
        '<section class="card"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap"><h2>Orçamento do mês</h2><span class="mut sm">' + fmt(k.totDesp) + ' de ' + fmt(totOrc) + ' (tudo)</span></div>' +
          (todas.length ? todas.map(function (r) {
            var over = r.uso > 1;
            return '<div style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between;gap:8px;font-size:14px"><span style="display:flex;align-items:center;gap:8px;color:var(--tx2)"><span class="dot" style="background:' + r.c.cor + '"></span>' + r.c.nome + '</span><span class="num"><strong>' + fmt(r.total) + '</strong> <span class="mut">/ ' + fmt(r.c.orc) + '</span></span></div>' +
              '<div class="bar"><div style="width:' + Math.min(100, Math.round(r.uso * 100)) + '%;background:' + (over ? 'var(--fix)' : r.c.cor) + '"></div></div>' +
              (over ? '<div style="font-size:12px;color:var(--negTx)">Passou ' + fmt(r.total - r.c.orc) + ' do orçamento</div>' : '') + '</div>';
          }).join('') : vazioCard('Sem gastos neste mês.')) +
        '</section></div>' +
      '<section class="card" style="gap:4px"><h2 style="margin-bottom:10px">Gastos variáveis de ' + nomeMes(ui.mes) + '</h2>' + (lista || vazioCard('Nenhum gasto variável neste mês.')) + '</section></div>';
  }

  function viewParc(k) {
    var ativas = dados.parcelas.filter(function (p) { var i = mesesEntre(p.inicio, ui.mes) + 1; return i >= 1 && i <= p.n; });
    var restante = ativas.reduce(function (a, p) { var i = mesesEntre(p.inicio, ui.mes) + 1; return a + (p.total / p.n) * (p.n - i + 1); }, 0);
    var pagos = k.parc.filter(function (p) { return p.pago; });
    var porConta = {}; k.parc.forEach(function (p) { porConta[p.pag] = (porConta[p.pag] || 0) + p.valor; });
    var lista = k.parc.map(function (p) {
      return '<div class="tx">' + btnPago(p.pid, 'parc', p.pago, p.desc) + '<span class="stripe" style="background:' + CAT[p.cat].cor + '"></span>' +
        '<div class="t"><b>' + esc(p.desc) + ' <span class="pill">' + p.i + '/' + p.n + '</span></b><span>' + esc(p.pag) + ' · total ' + fmt(p.total) + (p.i === p.n ? ' · última parcela' : ' · termina em ' + nomeMes(addMeses(p.inicio, p.n - 1)).toLowerCase()) + '</span></div>' +
        '<div class="num" style="font-weight:700;color:var(--negTx)">' + fmt(p.valor) + '</div>' +
        '<button class="del" aria-label="Apagar compra parcelada" data-act="del" data-k="parcelas" data-id="' + p.pid + '">×</button></div>';
    }).join('');
    return '<div class="stack">' +
      '<section class="card"><h2>Lançar compra parcelada</h2><form class="form" data-form="parc" autocomplete="off">' +
        '<label class="fld wide">Item / compra<input name="desc" type="text" placeholder="Ex.: Geladeira, roupas" required></label>' +
        '<label class="fld">Valor total (R$)<input name="valor" type="text" inputmode="decimal" placeholder="0,00" required></label>' +
        '<label class="fld">Nº de parcelas<input name="n" type="number" min="1" max="72" value="1"></label>' +
        '<label class="fld">1ª parcela em<input name="inicio" type="month" value="' + ui.mes + '"></label>' +
        contaSel('pag', 'Cartão de crédito') +
        '<label class="fld">Categoria<select name="cat">' + opts(CATS, 'outros') + '</select></label>' +
        '<button class="btn coral" type="submit">Adicionar compra</button></form>' + msgBox() +
        '<div class="note">As parcelas aparecem sozinhas nos meses seguintes, como as "parcelas herdadas" da sua planilha.</div></section>' +
      '<div class="grid g4">' +
        '<div class="card kpi"><div class="lbl">Parcelas deste mês</div><div class="big" style="color:var(--negTx)">' + fmt(k.totParc) + '</div><div class="mut sm">' + k.parc.length + ' compras ativas</div></div>' +
        '<div class="card kpi"><div class="lbl">Já pago</div><div class="big" style="color:var(--posTx)">' + fmt(soma(pagos)) + '</div><div class="mut sm">' + pagos.length + ' de ' + k.parc.length + '</div></div>' +
        '<div class="card kpi"><div class="lbl">Falta pagar no total</div><div class="big">' + fmt(restante) + '</div><div class="mut sm">contando este mês</div></div>' +
      '</div>' +
      '<div class="grid g2">' +
        '<section class="card" style="gap:4px"><h2 style="margin-bottom:10px">Parcelas de ' + nomeMes(ui.mes) + '</h2>' + (lista || vazioCard('Nenhuma parcela neste mês.')) + '</section>' +
        '<section class="card"><h2>Por cartão / conta</h2>' + (Object.keys(porConta).length ? Object.keys(porConta).map(function (c) { return '<div style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between;font-size:14px"><span style="color:var(--tx2)">' + esc(c) + '</span><span class="num" style="font-weight:600">' + fmt(porConta[c]) + '</span></div><div class="bar"><div style="width:' + Math.round(porConta[c] / k.totParc * 100) + '%;background:var(--fix)"></div></div></div>'; }).join('') : vazioCard('Sem parcelas.')) + '</section>' +
      '</div></div>';
  }

  function resumoContas(k) {
    var mapa = {};
    k.desp.forEach(function (d) { var c = d.pag || 'Sem conta', o = mapa[c] = mapa[c] || { mens: 0, parc: 0, pend: 0 }; if (d.parcela) o.parc += d.valor; else o.mens += d.valor; if (!d.pago) o.pend += d.valor; });
    var nomes = Object.keys(mapa).sort(function (a, b) { return (mapa[b].mens + mapa[b].parc) - (mapa[a].mens + mapa[a].parc); });
    if (!nomes.length) return vazioCard('Sem gastos neste mês.');
    return '<div class="tbl"><table><thead><tr><th scope="col">Conta / banco</th><th scope="col">Mensais</th><th scope="col">Parcelas</th><th scope="col">Total</th><th scope="col">%</th><th scope="col">Pendente</th></tr></thead><tbody>' +
      nomes.map(function (n) { var o = mapa[n], t = o.mens + o.parc; return '<tr><th scope="row">' + esc(n) + '</th><td class="num">' + fmt(o.mens) + '</td><td class="num">' + fmt(o.parc) + '</td><td class="num"><strong>' + fmt(t) + '</strong></td><td class="num">' + (k.totDesp ? Math.round(t / k.totDesp * 1000) / 10 : 0) + '%</td><td class="num" style="color:' + (o.pend ? 'var(--negTx)' : 'var(--mut)') + '">' + fmt(o.pend) + '</td></tr>'; }).join('') +
      '</tbody></table></div>';
  }

  function viewRel() {
    var ano = ui.mes.slice(0, 4);
    var meses = []; for (var i = 1; i <= 12; i++) { var m = ano + '-' + pad(i); var r = doMes(m); if (r.temDados || m <= MES_ATUAL) meses.push(r); }
    meses = meses.filter(function (r) { return r.temDados; });
    if (!meses.length) return '<section class="card">' + vazioCard('Ainda não há lançamentos em ' + ano + '.') + '</section>';
    var T = meses.reduce(function (a, r) { a.rec += r.totRec; a.fix += r.totFix; a.vari += r.totVar; a.parc += r.totParc; return a; }, { rec: 0, fix: 0, vari: 0, parc: 0 });
    var desp = T.fix + T.vari + T.parc, saldo = T.rec - desp, n = meses.length;
    var melhor = meses.slice().sort(function (a, b) { return b.saldo - a.saldo; })[0];
    var maiorGasto = meses.slice().sort(function (a, b) { return b.totDesp - a.totDesp; })[0];
    var todasDesp = []; meses.forEach(function (r) { todasDesp = todasDesp.concat(r.desp); });
    var cats = porCategoria(todasDesp, desp);
    var linhas = meses.map(function (r) {
      return '<tr><th scope="row"><button class="lnk" data-act="mes" data-m="' + r.m + '">' + MESES[+r.m.slice(5, 7) - 1] + '</button></th><td class="num">' + fmt(r.totRec) + '</td><td class="num">' + fmt(r.totFix) + '</td><td class="num">' + fmt(r.totVar) + '</td><td class="num">' + fmt(r.totParc) + '</td><td class="num" style="color:' + (r.saldo >= 0 ? 'var(--posTx)' : 'var(--negTx)') + '">' + fmt(r.saldo) + '</td><td class="num">' + r.taxa + '%</td></tr>';
    }).join('');
    return '<div class="stack">' +
      '<div class="grid g4">' +
        '<div class="card kpi"><div class="lbl">Receitas em ' + ano + '</div><div class="big" style="color:var(--posTx)">' + fmt(T.rec) + '</div><div class="mut sm">média de ' + fmt(T.rec / n) + ' por mês</div></div>' +
        '<div class="card kpi"><div class="lbl">Gastos em ' + ano + '</div><div class="big" style="color:var(--negTx)">' + fmt(desp) + '</div><div class="mut sm">' + Math.round(T.fix / desp * 100) + '% fixos · ' + Math.round(T.vari / desp * 100) + '% variáveis · ' + Math.round(T.parc / desp * 100) + '% parcelas</div></div>' +
        '<div class="card green kpi"><div class="lbl">Sobra acumulada</div><div class="big">' + fmt(saldo) + '</div><div class="mut sm">' + (T.rec ? Math.round(saldo / T.rec * 100) : 0) + '% da renda do ano</div></div>' +
        '<div class="card kpi"><div class="lbl">Melhor mês</div><div class="big" style="color:var(--goldTx)">' + MESES[+melhor.m.slice(5, 7) - 1] + '</div><div class="mut sm">sobrou ' + fmt(melhor.saldo) + ' · maior gasto em ' + MESES[+maiorGasto.m.slice(5, 7) - 1].toLowerCase() + '</div></div>' +
      '</div>' +
      '<section class="card"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;align-items:center"><h2>Mês a mês em ' + ano + '</h2><button class="btn dark" style="width:auto" data-act="csv">Exportar planilha (CSV)</button></div>' +
        barrasMeses(meses, 190) +
        '<div class="tbl"><table><thead><tr><th scope="col">Mês</th><th scope="col">Receitas</th><th scope="col">Fixos</th><th scope="col">Variáveis</th><th scope="col">Parcelas</th><th scope="col">Saldo</th><th scope="col">Poupança</th></tr></thead><tbody>' + linhas +
        '</tbody><tfoot><tr><th scope="row">Total</th><td class="num">' + fmt(T.rec) + '</td><td class="num">' + fmt(T.fix) + '</td><td class="num">' + fmt(T.vari) + '</td><td class="num">' + fmt(T.parc) + '</td><td class="num">' + fmt(saldo) + '</td><td class="num">' + (T.rec ? Math.round(saldo / T.rec * 100) : 0) + '%</td></tr></tfoot></table></div>' +
        '<div class="note">Toque no nome do mês para abrir os lançamentos dele.</div></section>' +
      '<div class="grid g2">' +
        '<section class="card"><h2>Gastos do ano por categoria</h2>' + donut(cats, desp) + '</section>' +
        '<section class="card"><h2>Fixos x variáveis</h2>' +
          '<div class="alloc"><div style="width:' + (T.fix / desp * 100) + '%;background:var(--fix)"></div><div style="width:' + (T.vari / desp * 100) + '%;background:var(--vari)"></div></div>' +
          '<div class="grid gs"><div><div class="mut sm">Fixos no ano</div><div class="num" style="font-size:22px;font-weight:700;color:var(--fixTx)">' + fmt(T.fix) + '</div><div class="mut sm">' + fmt(T.fix / n) + ' por mês</div></div>' +
          '<div><div class="mut sm">Variáveis no ano</div><div class="num" style="font-size:22px;font-weight:700;color:var(--variTx)">' + fmt(T.vari) + '</div><div class="mut sm">' + fmt(T.vari / n) + ' por mês</div></div></div>' +
          '<div class="ins"><span class="dot" style="background:var(--gold)"></span><div>Regra 50-30-20: até 50% da renda em gastos essenciais, 30% em estilo de vida e 20% guardados. Seus fixos ficaram em ' + (T.rec ? Math.round(T.fix / T.rec * 100) : 0) + '% da renda e você guardou ' + (T.rec ? Math.round(saldo / T.rec * 100) : 0) + '%.</div></div>' +
        '</section></div></div>';
  }

  function viewInv(k) {
    var sobra = Math.max(0, k.saldo);
    var aloc = [['Reserva de emergência', 40, 'var(--pos)'], ['Renda fixa', 35, '#60A5FA'], ['Renda variável', 25, 'var(--gold)']];
    var pf = PERFIS[ui.simPerfil] || PERFIS.moderado;
    var aporte = parse(ui.simAporte), n = Number(ui.simAnos) * 12, i = Math.pow(1 + pf.taxa, 1 / 12) - 1;
    var final = aporte * ((Math.pow(1 + i, n) - 1) / i), investido = aporte * n;
    function cor(nv) { return nv === 1 ? 'var(--pos)' : nv === 2 ? '#FBBF24' : 'var(--fix)'; }
    return '<div class="stack">' +
      '<section class="card green" style="gap:18px"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:16px;align-items:flex-end">' +
        '<div><div class="lbl" style="font-size:14px">Disponível para investir em ' + nomeMes(ui.mes) + '</div><div class="big" style="font-size:36px;margin-top:6px">' + fmt(k.saldo) + '</div></div>' +
        '<div style="font-size:14px;color:var(--heroMut);max-width:420px;line-height:1.5">Sugestão do Jarvis para dividir a sobra, começando pela reserva de emergência.</div></div>' +
        '<div class="alloc">' + aloc.map(function (a) { return '<div style="width:' + a[1] + '%;background:' + a[2] + '"></div>'; }).join('') + '</div>' +
        '<div class="grid gs">' + aloc.map(function (a) { return '<div style="display:flex;gap:10px"><span class="dot" style="margin-top:5px;background:' + a[2] + '"></span><div><div style="font-size:14px;color:var(--tx2)">' + a[0] + ' · ' + a[1] + '%</div><div class="num" style="font-size:18px;font-weight:700">' + fmt(sobra * a[1] / 100) + '</div></div></div>'; }).join('') + '</div>' +
      '</section>' +
      '<h2 style="font-size:20px">Opções de investimento</h2>' +
      '<div class="grid g3">' + OPCOES.map(function (o) {
        var c = cor(o.n);
        return '<article class="card" style="gap:12px"><span class="tag" style="align-self:flex-start">' + o.tipo + '</span><h3>' + o.nome + '</h3>' +
          '<p style="margin:0;font-size:14px;line-height:1.5;color:var(--tx2)">' + o.desc + '</p>' +
          '<div style="display:flex;flex-wrap:wrap;gap:18px;font-size:13px;margin-top:auto"><div><div class="mut">Risco</div><div class="risk"><i style="background:' + c + '"></i><i' + (o.n >= 2 ? ' style="background:' + c + '"' : '') + '></i><i' + (o.n >= 3 ? ' style="background:' + c + '"' : '') + '></i><span style="margin-left:4px;color:var(--tx2)">' + o.risco + '</span></div></div>' +
          '<div><div class="mut">Liquidez</div><div style="margin-top:2px;color:var(--tx2)">' + o.liq + '</div></div></div>' +
          '<button class="btn dark" data-act="perfil" data-p="' + o.p + '">Simular perfil ' + PERFIS[o.p].nome + '</button></article>';
      }).join('') + '</div>' +
      '<section class="card" id="simulador" style="gap:18px"><h2>Simulador de investimento</h2><form class="form" data-form="sim">' +
        '<label class="fld">Aporte mensal (R$)<input name="aporte" type="text" inputmode="decimal" value="' + esc(ui.simAporte) + '"></label>' +
        '<label class="fld">Prazo<select name="anos">' + [['1', '1 ano'], ['3', '3 anos'], ['5', '5 anos'], ['10', '10 anos'], ['20', '20 anos']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === ui.simAnos ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
        '<label class="fld">Perfil<select name="perfil">' + Object.keys(PERFIS).map(function (p) { return '<option value="' + p + '"' + (p === ui.simPerfil ? ' selected' : '') + '>' + PERFIS[p].nome + ' · ' + Math.round(PERFIS[p].taxa * 100) + '% a.a.</option>'; }).join('') + '</select></label>' +
      '</form>' +
      '<div class="grid gs">' +
        '<div class="box"><div class="mut sm">Você investe</div><div class="num" style="font-size:22px;font-weight:700;margin-top:4px">' + fmt(investido) + '</div></div>' +
        '<div class="box"><div class="mut sm">Rendimento estimado</div><div class="num" style="font-size:22px;font-weight:700;margin-top:4px;color:var(--goldTx)">' + fmt(final - investido) + '</div></div>' +
        '<div class="box g"><div style="font-size:13px;color:var(--heroMut)">Valor no fim do prazo</div><div class="num" style="font-size:22px;font-weight:700;margin-top:4px;color:var(--posTx)">' + fmt(final) + '</div></div>' +
      '</div><div class="note">Taxas ilustrativas, antes de impostos. Não é recomendação de investimento.</div></section></div>';
  }

  var TITULOS = { dash: ['Seu mês com o Jarvis', 'Início'], rec: ['Entradas', 'Receitas'], fix: ['Compromissos do mês', 'Gastos fixos'], vari: ['Dia a dia', 'Gastos variáveis'], parc: ['Compras parceladas', 'Cartão e parcelas'], rel: ['Análise', 'Relatórios'], inv: ['Faça o dinheiro trabalhar', 'Investimentos'] };
  var NAV = [['dash', 'Início', ICON.dash], ['rec', 'Receitas', ICON.down], ['fix', 'Fixos', ICON.fixo], ['vari', 'Variáveis', ICON.vari], ['parc', 'Cartão', ICON.card], ['rel', 'Relatórios', ICON.rel], ['inv', 'Investir', ICON.inv]];

  function render() {
    var k = doMes(ui.mes);
    var views = { parc: viewParc, rec: viewRec, fix: viewFix, vari: viewVar, rel: viewRel, inv: viewInv };
    var body = (views[ui.tab] || viewDash)(k);
    var rel = ui.tab === 'rel';
    var seletor = rel
      ? '<div class="msel"><button data-act="ano" data-d="-1" aria-label="Ano anterior">' + svg(ICON.prev) + '</button><span>' + ui.mes.slice(0, 4) + '</span><button data-act="ano" data-d="1" aria-label="Próximo ano">' + svg(ICON.next) + '</button></div>'
      : '<div class="msel"><button data-act="mesd" data-d="-1" aria-label="Mês anterior">' + svg(ICON.prev) + '</button><span>' + nomeMes(ui.mes) + '</span><button data-act="mesd" data-d="1" aria-label="Próximo mês">' + svg(ICON.next) + '</button></div>';
    document.getElementById('app').innerHTML =
      '<div class="shell"><aside class="side">' +
        '<div class="brand">' + LOGO + '<div><b>Jarvis</b><small>seu assistente financeiro</small></div></div>' +
        '<nav class="nav" aria-label="Seções">' + NAV.map(function (n) { return '<button data-act="tab" data-tab="' + n[0] + '"' + (ui.tab === n[0] ? ' class="on" aria-current="page"' : '') + '>' + svg(n[2]) + '<span>' + n[1] + '</span></button>'; }).join('') + '</nav>' +
        '<div class="patr"><div class="k">Saldo de ' + MESES[+ui.mes.slice(5, 7) - 1].toLowerCase() + '</div><div class="num" style="font-size:24px;font-weight:700;margin-top:6px">' + fmt(k.saldo) + '</div><div style="font-size:13px;color:var(--posTx);margin-top:4px">' + k.taxa + '% da renda guardada</div>' +
        '</div>' +
      '</aside><main>' +
        '<header class="top"><div style="display:flex;align-items:center;gap:12px"><span class="mlogo">' + LOGO + '</span><div><div class="mut" style="font-size:14px">' + TITULOS[ui.tab][0] + '</div><h1>' + TITULOS[ui.tab][1] + '</h1></div></div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center">' + seletor + (ui.mes !== MES_ATUAL ? '<button class="chip" data-act="hoje">Mês atual</button>' : '') + '<button class="iconbtn" data-act="tema" aria-label="' + (tema === 'claro' ? 'Usar tema escuro' : 'Usar tema claro') + '">' + svg(tema === 'claro' ? 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z' : 'M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z') + '</button></div></header>' +
        body + '<footer class="foot"><span>Seus dados ficam salvos só neste navegador.</span><button class="mini" data-act="backup">Exportar backup</button><button class="mini" data-act="importar">Importar backup</button><input type="file" id="arquivo" accept=".json,application/json" hidden><button class="mini" data-act="zerar">Começar do zero</button><button class="mini" data-act="reset">Restaurar dados de exemplo</button></footer></main></div>';
  }

  /* ---------- ações ---------- */
  function baixar(nome, conteudo, tipo) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo })); a.download = nome; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  function baixarCSV() {
    var ano = ui.mes.slice(0, 4), rows = [['Data', 'Tipo', 'Descrição', 'Categoria', 'Conta / Banco', 'Previsto', 'Valor', 'Status']];
    for (var i = 1; i <= 12; i++) {
      var r = doMes(ano + '-' + pad(i));
      r.rec.forEach(function (x) { rows.push([x.data, x.fixa ? 'Receita fixa' : 'Receita', x.desc, x.tipo, x.pag || '', x.valor, x.recebido, x.recebido >= x.valor ? 'Recebido' : 'Pendente']); });
      r.fix.forEach(function (x) { rows.push([x.data, 'Gasto fixo', x.desc, CAT[x.cat].nome, x.pag || '', x.valor, -x.valor, x.pago ? 'Pago' : 'Pendente']); });
      r.vari.forEach(function (x) { rows.push([x.data, 'Gasto variável', x.desc, CAT[x.cat].nome, x.pag || '', x.valor, -x.valor, x.pago ? 'Pago' : 'Pendente']); });
      r.parc.forEach(function (x) { rows.push([x.data, 'Parcela ' + x.i + '/' + x.n, x.desc, CAT[x.cat].nome, x.pag || '', x.valor, -x.valor, x.pago ? 'Pago' : 'Pendente']); });
    }
    var csv = '﻿' + rows.map(function (l) { return l.map(function (c) { return typeof c === 'number' ? String(Math.round(c * 100) / 100).replace('.', ',') : '"' + String(c).replace(/"/g, '""') + '"'; }).join(';'); }).join('\n');
    baixar('jarvis-' + ano + '.csv', csv, 'text/csv;charset=utf-8');
  }
  function importar(arquivo) {
    var leitor = new FileReader();
    leitor.onload = function () {
      try {
        var d = JSON.parse(leitor.result);
        if (d && d.app === 'jarvis-financas' && d.dados) d = d.dados;
        if (!d || !Array.isArray(d.receitas) || !Array.isArray(d.despesas) || !Array.isArray(d.fixas)) throw new Error('formato');
        if (!confirm('Substituir os dados deste navegador pelos do arquivo "' + arquivo.name + '"?')) return;
        dados = normalizar(d); salvar(); ui.tab = 'dash'; ui.msg = '';
        ui.chat.push({ me: false, txt: 'Pronto! Importei seus dados de "' + arquivo.name + '".' });
        render();
      } catch (er) { alert('Não consegui ler esse arquivo. Use um backup exportado pelo Jarvis (.json).'); }
    };
    leitor.readAsText(arquivo);
  }

  function conversar(q) {
    q = q.trim(); if (!q) return;
    ui.chat.push({ me: true, txt: q }); ui.chat.push({ me: false, txt: responder(q) });
    if (ui.chat.length > 30) ui.chat = ui.chat.slice(-30);
    render();
    var box = document.getElementById('msgs'); if (box) box.scrollTop = box.scrollHeight;
    var inp = document.querySelector('.chatbar input'); if (inp && window.matchMedia('(min-width: 761px)').matches) inp.focus();
  }
  function porId(lista, id) { return lista.filter(function (x) { return x.id === id; })[0]; }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var a = b.getAttribute('data-act'), id = Number(b.getAttribute('data-id'));
    if (a === 'tab') { ui.tab = b.getAttribute('data-tab'); ui.msg = ''; render(); window.scrollTo(0, 0); return; }
    if (a === 'mesd') { ui.mes = addMeses(ui.mes, +b.getAttribute('data-d')); ui.msg = ''; }
    else if (a === 'ano') { ui.mes = addMeses(ui.mes, 12 * +b.getAttribute('data-d')); }
    else if (a === 'hoje') { ui.mes = MES_ATUAL; }
    else if (a === 'mes') { ui.mes = b.getAttribute('data-m'); ui.tab = 'dash'; window.scrollTo(0, 0); }
    else if (a === 'del') {
      var key = b.getAttribute('data-k');
      if (key === 'parcelas') { var pc = porId(dados.parcelas, id); if (!pc || !confirm('Apagar a compra "' + pc.desc + '" e todas as parcelas dela?')) return; }
      dados[key] = dados[key].filter(function (x) { return x.id !== id; }); salvar();
    }
    else if (a === 'endfix') {
      var f = porId(dados.fixas, id); if (!f) return;
      if (!confirm('Encerrar "' + f.desc + '" a partir de ' + nomeMes(ui.mes) + '? Os meses anteriores continuam no histórico.')) return;
      if (f.inicio >= ui.mes) dados.fixas = dados.fixas.filter(function (x) { return x.id !== id; }); else f.fim = addMeses(ui.mes, -1);
      salvar();
    }
    else if (a === 'pago') {
      var kind = b.getAttribute('data-kind');
      if (kind === 'var') { var dv = porId(dados.despesas, id); if (dv) dv.pago = dv.pago === false; }
      else if (kind === 'atr') { var at = porId(dados.atrasadas, id); if (at) at.pago = !at.pago; }
      else { var chave = kind === 'parc' ? 'p' + id : id, l = dados.pagos[ui.mes] = dados.pagos[ui.mes] || [], p = l.indexOf(chave); if (p >= 0) l.splice(p, 1); else l.push(chave); }
      salvar();
    }
    else if (a === 'editfix') {
      var fx = porId(dados.fixas, id); if (!fx) return;
      var nv = prompt('Novo valor mensal de "' + fx.desc + '":', String(fx.valor).replace('.', ',')); if (nv === null) return;
      var nd = prompt('Dia do vencimento (1 a 31):', String(fx.dia)); if (nd === null) return;
      if (parse(nv) > 0) fx.valor = parse(nv); fx.dia = Math.min(31, Math.max(1, parseInt(nd, 10) || fx.dia));
      salvar();
    }
    else if (a === 'receber') {
      var fixa = b.getAttribute('data-fixa') === '1', alvo = fixa ? porId(dados.fixas, id) : porId(dados.receitas, id); if (!alvo) return;
      var atual = fixa ? doMes(ui.mes).rec.filter(function (r) { return r.fid === id; })[0].recebido : (alvo.recebido != null ? alvo.recebido : alvo.valor);
      var resp = prompt('Quanto de "' + alvo.desc + '" já entrou em ' + nomeMes(ui.mes) + '? (previsto: ' + fmt(alvo.valor) + ')', String(atual).replace('.', ','));
      if (resp === null) return;
      var v = parse(resp);
      if (fixa) { (dados.recebidos[ui.mes] = dados.recebidos[ui.mes] || {})[id] = v; } else alvo.recebido = v;
      salvar();
    }
    else if (a === 'perfil') { ui.simPerfil = b.getAttribute('data-p'); render(); var s = document.getElementById('simulador'); if (s) s.scrollIntoView({ behavior: 'smooth' }); return; }
    else if (a === 'csv') { baixarCSV(); return; }
    else if (a === 'backup') { baixar('jarvis-backup-' + HOJE + '.json', JSON.stringify({ app: 'jarvis-financas', versao: 1, exportadoEm: HOJE, dados: dados }, null, 1), 'application/json'); return; }
    else if (a === 'importar') { document.getElementById('arquivo').click(); return; }
    else if (a === 'tema') { tema = tema === 'claro' ? 'escuro' : 'claro'; document.documentElement.setAttribute('data-tema', tema); try { localStorage.setItem('jarvis-tema', tema); } catch (er) { /* ignora */ } }
    else if (a === 'ask') { conversar(b.getAttribute('data-q')); return; }
    else if (a === 'reset') { if (!confirm('Apagar seus lançamentos e voltar aos dados de exemplo?')) return; dados = exemplo(); salvar(); }
    else if (a === 'zerar') { if (!confirm('Apagar todos os lançamentos para começar com os seus dados?')) return; dados = vazio(); salvar(); ui.mes = MES_ATUAL; ui.tab = 'rec'; ui.msg = 'Tudo limpo. Comece lançando seu salário e marque "Repetir todo mês".'; }
    render();
  });

  document.addEventListener('submit', function (e) {
    var f = e.target, tipo = f.getAttribute('data-form'); if (!tipo) return;
    e.preventDefault();
    if (tipo === 'sim') return;
    if (tipo === 'chat') { conversar(String(new FormData(f).get('q') || '')); return; }
    var fd = new FormData(f), desc = String(fd.get('desc') || '').trim(), valor = parse(fd.get('valor')), pag = String(fd.get('pag') || '');
    if (!desc || valor <= 0) { ui.msg = 'Preencha a descrição e um valor maior que zero.'; render(); return; }
    var data = String(fd.get('data') || dataPadrao(ui.mes)), mesL = data.slice(0, 7), aviso = '';
    var mesOk = function (v) { return /^\d{4}-\d{2}$/.test(String(v)) ? String(v) : ui.mes; };
    if (tipo === 'rec') {
      var recTxt = String(fd.get('recebido') || '').trim(), recebido = recTxt === '' ? valor : parse(recTxt);
      if (fd.get('fixa')) {
        var nf = { id: dados.nextId++, kind: 'rec', desc: desc, tipo: fd.get('tipo'), valor: valor, dia: +data.slice(8, 10), inicio: mesL, fim: null, pag: pag };
        dados.fixas.push(nf); (dados.recebidos[mesL] = dados.recebidos[mesL] || {})[nf.id] = recebido;
        ui.msg = 'Receita fixa adicionada: entra todo mês a partir de ' + nomeMes(mesL) + '.';
      } else {
        dados.receitas.push({ id: dados.nextId++, desc: desc, tipo: fd.get('tipo'), valor: valor, recebido: recebido, data: data, pag: pag });
        ui.msg = 'Receita adicionada.';
      }
    } else if (tipo === 'fix') {
      var ini = mesOk(fd.get('inicio'));
      dados.fixas.push({ id: dados.nextId++, kind: 'desp', desc: desc, cat: fd.get('cat'), valor: valor, dia: Math.min(31, Math.max(1, parseInt(fd.get('dia'), 10) || 1)), inicio: ini, fim: null, pag: pag });
      ui.msg = 'Gasto fixo adicionado: aparece todo mês a partir de ' + nomeMes(ini) + '.'; mesL = ini;
    } else if (tipo === 'parc') {
      var n = Math.min(72, Math.max(1, parseInt(fd.get('n'), 10) || 1)), ip = mesOk(fd.get('inicio'));
      dados.parcelas.push({ id: dados.nextId++, desc: desc, total: valor, n: n, inicio: ip, pag: pag, cat: fd.get('cat') });
      ui.msg = 'Compra adicionada: ' + n + 'x de ' + fmt(valor / n) + ', de ' + nomeMes(ip).toLowerCase() + ' a ' + nomeMes(addMeses(ip, n - 1)).toLowerCase() + '.'; mesL = ip;
    } else if (tipo === 'atr') {
      dados.atrasadas.push({ id: dados.nextId++, desc: desc, venc: String(fd.get('venc') || ''), valor: valor, juros: parse(fd.get('juros')), pago: false });
      ui.msg = ''; mesL = ui.mes;
    } else {
      dados.despesas.push({ id: dados.nextId++, desc: desc, cat: fd.get('cat'), valor: valor, data: data, pag: pag, pago: !!fd.get('pago') });
      ui.msg = 'Gasto adicionado.';
    }
    if (mesL > ui.mes || (['fix', 'parc', 'atr'].indexOf(tipo) < 0 && mesL !== ui.mes)) { aviso = ' Abrindo ' + nomeMes(mesL) + '.'; ui.mes = mesL; }
    ui.msg += aviso;
    salvar(); render();
  });

  document.addEventListener('change', function (e) {
    if (e.target.id === 'arquivo') { if (e.target.files[0]) importar(e.target.files[0]); e.target.value = ''; return; }
    var f = e.target.form; if (!f || f.getAttribute('data-form') !== 'sim') return;
    var fd = new FormData(f); ui.simAporte = fd.get('aporte'); ui.simAnos = fd.get('anos'); ui.simPerfil = fd.get('perfil'); render();
  });

  render();
})();
