(function () {
  'use strict';

  var STORAGE_KEY = 'jarvis-financas-v2';
  var HOJE = (function () { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); })();
  var MES_ATUAL = HOJE.slice(0, 7);

  var CATS = [
    { id: 'moradia', nome: 'Moradia', cor: '#60A5FA', orc: 2900 },
    { id: 'alimentacao', nome: 'Alimentação', cor: '#2EE59D', orc: 1300 },
    { id: 'transporte', nome: 'Transporte', cor: '#FBBF24', orc: 650 },
    { id: 'saude', nome: 'Saúde', cor: '#F472B6', orc: 600 },
    { id: 'lazer', nome: 'Lazer', cor: '#A78BFA', orc: 450 },
    { id: 'educacao', nome: 'Educação', cor: '#22D3EE', orc: 500 },
    { id: 'assinaturas', nome: 'Assinaturas', cor: '#FB923C', orc: 250 },
    { id: 'outros', nome: 'Outros', cor: '#94A3B8', orc: 400 }
  ];
  var CAT = {}; CATS.forEach(function (c) { CAT[c.id] = c; });
  var TIPOS_REC = ['Salário', 'Freelance', 'Rendimentos', 'Vendas', 'Aluguel recebido', 'Outros'];
  var PAGS = ['Pix', 'Débito', 'Crédito', 'Boleto', 'Débito automático', 'Dinheiro'];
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
    var d = { receitas: [], despesas: [], fixas: [], pagos: {}, nextId: 1 };
    var inicio = addMeses(MES_ATUAL, -5);
    function fixa(kind, desc, x, valor, diaV, ini) { d.fixas.push({ id: d.nextId++, kind: kind, desc: desc, cat: kind === 'desp' ? x : undefined, tipo: kind === 'rec' ? x : undefined, valor: valor, dia: diaV, inicio: ini || inicio, fim: null }); }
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
    return d;
  }
  function vazio() { return { receitas: [], despesas: [], fixas: [], pagos: {}, nextId: 1 }; }

  function carregar() {
    try {
      var d = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (d && Array.isArray(d.receitas) && Array.isArray(d.despesas) && Array.isArray(d.fixas)) { d.pagos = d.pagos || {}; return d; }
    } catch (e) { /* ignora */ }
    return exemplo();
  }
  var dados = carregar();
  var ui = { tab: 'dash', mes: MES_ATUAL, msg: '', simAporte: '1500', simAnos: '5', simPerfil: 'moderado' };
  function salvar() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(dados)); } catch (e) { /* ignora */ } }

  /* ---------- cálculo por mês ---------- */
  function ativa(f, m) { return f.inicio <= m && (!f.fim || f.fim >= m); }
  function doMes(m) {
    var pagos = dados.pagos[m] || [];
    var fixasMes = dados.fixas.filter(function (f) { return ativa(f, m); }).map(function (f) {
      return { id: 'f' + f.id, fid: f.id, desc: f.desc, cat: f.cat, tipo: f.tipo, valor: f.valor, data: dataNoMes(m, f.dia), fixa: true, kind: f.kind, pago: pagos.indexOf(f.id) >= 0, pag: 'Fixo' };
    });
    var rec = dados.receitas.filter(function (r) { return r.data.slice(0, 7) === m; }).concat(fixasMes.filter(function (f) { return f.kind === 'rec'; }));
    var fix = fixasMes.filter(function (f) { return f.kind === 'desp'; });
    var vari = dados.despesas.filter(function (x) { return x.data.slice(0, 7) === m; });
    var totRec = soma(rec), totFix = soma(fix), totVar = soma(vari), totDesp = totFix + totVar, saldo = totRec - totDesp;
    return { m: m, rec: rec, fix: fix, vari: vari, totRec: totRec, totFix: totFix, totVar: totVar, totDesp: totDesp, saldo: saldo,
      taxa: totRec ? Math.round(saldo / totRec * 100) : 0, temDados: rec.length + fix.length + vari.length > 0 };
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
    prev: 'M15 18l-6-6 6-6', next: 'M9 6l6 6-6 6', check: 'M5 12l5 5 9-10'
  };
  function svg(d, size, w) { return '<svg width="' + (size || 20) + '" height="' + (size || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>'; }
  function opts(list, sel) { return list.map(function (o) { var v = typeof o === 'string' ? o : o.id, l = typeof o === 'string' ? o : o.nome; return '<option value="' + v + '"' + (v === sel ? ' selected' : '') + '>' + l + '</option>'; }).join(''); }
  function msgBox() { return '<div class="msg" role="status">' + esc(ui.msg) + '</div>'; }
  function tagFixa(t) { return t.fixa ? ' <span class="pill">Fixa</span>' : ''; }

  function linha(t, k, acoes) {
    var rec = k === 'rec', cor = rec ? '#2EE59D' : '#FF9B7A';
    var sub = rec ? t.tipo : CAT[t.cat].nome + (t.pag && !t.fixa ? ' · ' + t.pag : '');
    var left = rec ? '<span class="i" style="background:#11281F;color:#2EE59D">' + svg(ICON.down, 18, 2.2) + '</span>'
      : '<span class="stripe" style="background:' + CAT[t.cat].cor + '"></span>';
    var btn = '';
    if (acoes) {
      if (t.fixa) btn = '<button class="del" title="Encerrar a partir deste mês" aria-label="Encerrar lançamento fixo" data-act="endfix" data-id="' + t.fid + '">×</button>';
      else btn = '<button class="del" aria-label="Remover lançamento" data-act="del" data-k="' + (rec ? 'receitas' : 'despesas') + '" data-id="' + t.id + '">×</button>';
    }
    return '<div class="tx">' + left + '<div class="t"><b>' + esc(t.desc) + tagFixa(t) + '</b><span>' + esc(sub) + ' · ' + dia(t.data) + '</span></div>' +
      '<div class="num" style="font-weight:700;color:' + cor + '">' + (acoes ? '' : rec ? '+ ' : '− ') + fmt(t.valor) + '</div>' + btn + '</div>';
  }

  function barrasMeses(lista, altura) {
    var max = Math.max.apply(null, lista.map(function (r) { return Math.max(r.totRec, r.totDesp); }).concat([1]));
    var bars = lista.map(function (r) {
      var hR = Math.round(r.totRec / max * altura), hF = Math.round(r.totFix / max * altura), hV = Math.round(r.totVar / max * altura);
      return '<div class="m" title="' + nomeMes(r.m) + ': receitas ' + fmt(r.totRec) + ', fixos ' + fmt(r.totFix) + ', variáveis ' + fmt(r.totVar) + '">' +
        '<div style="height:' + hR + 'px;background:#2EE59D"></div>' +
        '<div class="stk"><div style="height:' + hV + 'px;background:#FFC2AE"></div><div style="height:' + hF + 'px;background:#FF7A52"></div></div></div>';
    }).join('');
    return '<div class="chart" style="height:' + (altura + 20) + 'px">' + bars + '</div><div class="months">' + lista.map(function (r) { return '<div>' + curtoMes(r.m) + '</div>'; }).join('') + '</div>' +
      '<div class="leg"><span><span class="dot" style="background:#2EE59D"></span>Receitas</span><span><span class="dot" style="background:#FF7A52"></span>Gastos fixos</span><span><span class="dot" style="background:#FFC2AE"></span>Gastos variáveis</span></div>';
  }

  function donut(cats, total) {
    var C = 2 * Math.PI * 70, acc = 0, segs = '';
    cats.forEach(function (r) {
      var len = r.total / total * C;
      segs += '<circle cx="90" cy="90" r="70" fill="none" stroke="' + r.c.cor + '" stroke-width="22" stroke-dasharray="' + Math.max(0, len - 2).toFixed(2) + ' ' + C.toFixed(2) + '" stroke-dashoffset="' + (-acc).toFixed(2) + '" transform="rotate(-90 90 90)"/>';
      acc += len;
    });
    var legend = cats.map(function (r) { return '<div class="legend"><span class="dot" style="background:' + r.c.cor + '"></span><span class="n">' + r.c.nome + '</span><span class="mut">' + r.pct + '%</span><span class="v num">' + fmt(r.total) + '</span></div>'; }).join('');
    return '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:24px"><div class="donut"><svg width="180" height="180" viewBox="0 0 180 180" role="img" aria-label="Gastos por categoria"><circle cx="90" cy="90" r="70" fill="none" stroke="#16202B" stroke-width="22"/>' + segs + '</svg>' +
      '<div class="c"><div class="mut" style="font-size:12px">gasto total</div><div class="num" style="font-size:16px;font-weight:700">' + fmt(total) + '</div></div></div>' +
      '<div style="flex:1 1 220px;min-width:0;display:flex;flex-direction:column;gap:10px">' + (legend || '<p class="mut">Nenhum gasto neste mês.</p>') + '</div></div>';
  }

  function vazioCard(txt) { return '<p class="mut" style="margin:8px 0">' + txt + '</p>'; }

  /* ---------- telas ---------- */
  function viewDash(k) {
    var hist = []; for (var i = 5; i >= 0; i--) hist.push(doMes(addMeses(ui.mes, -i)));
    var comDados = hist.filter(function (r) { return r.temDados; });
    var media = comDados.length ? comDados.reduce(function (a, r) { return a + r.saldo; }, 0) / comDados.length : 0;
    var cats = porCategoria(k.fix.concat(k.vari), k.totDesp);
    var ant = doMes(addMeses(ui.mes, -1));
    var ins = [], top = cats[0];
    if (top) ins.push([top.c.cor, top.c.nome + ' leva ' + top.pct + '% dos seus gastos em ' + MESES[+ui.mes.slice(5, 7) - 1].toLowerCase() + ' (' + fmt(top.total) + ').']);
    if (k.totRec) ins.push(['#FF7A52', 'Seus gastos fixos comprometem ' + Math.round(k.totFix / k.totRec * 100) + '% da renda. ' + (k.totFix / k.totRec <= 0.5 ? 'Dentro do limite saudável de 50%.' : 'Acima dos 50% recomendados: vale renegociar algum contrato.')]);
    if (ant.totVar && k.totVar) { var dv = Math.round((k.totVar / ant.totVar - 1) * 100); ins.push([dv > 0 ? '#FF9B7A' : '#2EE59D', 'Gastos variáveis ' + (dv > 0 ? 'subiram ' + dv : 'caíram ' + Math.abs(dv)) + '% em relação a ' + MESES[+ant.m.slice(5, 7) - 1].toLowerCase() + '.']); }
    if (k.totRec) ins.push(['#E9C46A', k.taxa >= 20 ? 'Você guardou ' + k.taxa + '% da renda, acima da meta de 20%.' : 'Você guardou ' + k.taxa + '% da renda. A meta saudável é pelo menos 20%.']);
    var pend = k.fix.filter(function (f) { return !f.pago; });
    var recentes = k.rec.map(function (r) { return { t: r, k: 'rec' }; }).concat(k.vari.concat(k.fix).map(function (d) { return { t: d, k: 'desp' }; }))
      .sort(function (a, b) { return porData(a.t, b.t); }).slice(0, 6).map(function (x) { return linha(x.t, x.k, false); }).join('');

    return '<div class="stack">' +
      '<div class="grid g4">' +
        '<div class="card green kpi"><div class="lbl">Saldo do mês</div><div class="big">' + fmt(k.saldo) + '</div><div class="mut sm">' + k.taxa + '% da renda guardada</div></div>' +
        '<div class="card kpi"><div class="lbl">Receitas</div><div class="big" style="color:#2EE59D">' + fmt(k.totRec) + '</div><div class="mut sm">' + k.rec.length + ' lançamentos</div></div>' +
        '<div class="card kpi"><div class="lbl">Gastos fixos</div><div class="big" style="color:#FF7A52">' + fmt(k.totFix) + '</div><div class="mut sm">' + (pend.length ? pend.length + ' a pagar · ' + fmt(soma(pend)) : 'tudo pago') + '</div></div>' +
        '<div class="card kpi"><div class="lbl">Gastos variáveis</div><div class="big" style="color:#FFC2AE">' + fmt(k.totVar) + '</div><div class="mut sm">' + k.vari.length + ' lançamentos</div></div>' +
      '</div>' +
      '<div class="grid g2">' +
        '<section class="card"><h2>Para onde vai seu dinheiro</h2>' + donut(cats, k.totDesp) + '</section>' +
        '<section class="card"><h2>Últimos 6 meses</h2>' + barrasMeses(hist, 170) +
          '<div style="font-size:14px;color:#A9B8C8">Média de sobra: <strong class="num" style="color:#E8EEF5">' + fmt(media) + '</strong> por mês</div></section>' +
      '</div>' +
      '<div class="grid g2">' +
        '<section class="card navy" style="gap:14px"><div style="display:flex;align-items:center;gap:10px"><span style="color:#E9C46A">' + svg('M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z', 22) + '</span><h2>Jarvis analisou seu mês</h2></div>' +
          (ins.length ? ins.map(function (i) { return '<div class="ins"><span class="dot" style="background:' + i[0] + '"></span><div>' + esc(i[1]) + '</div></div>'; }).join('') : vazioCard('Lance suas receitas e gastos para o Jarvis analisar o mês.')) +
          '<div style="display:flex;flex-wrap:wrap;gap:10px"><button class="btn ghost" data-act="tab" data-tab="rel">Ver relatórios</button><button class="btn ghost" data-act="tab" data-tab="inv">Onde investir a sobra</button></div></section>' +
        '<section class="card" style="gap:4px"><h2 style="margin-bottom:10px">Últimos lançamentos</h2>' + (recentes || vazioCard('Nenhum lançamento neste mês.')) + '</section>' +
      '</div></div>';
  }

  function viewRec(k) {
    var porTipo = TIPOS_REC.map(function (t) { return { t: t, total: soma(k.rec.filter(function (r) { return r.tipo === t; })) }; })
      .filter(function (x) { return x.total > 0; }).sort(function (a, b) { return b.total - a.total; });
    var fixasRec = soma(k.rec.filter(function (r) { return r.fixa; }));
    return '<div class="stack">' +
      '<section class="card"><h2>Lançar receita</h2><form class="form" data-form="rec" autocomplete="off">' +
        '<label class="fld wide">Descrição<input name="desc" type="text" placeholder="Ex.: Salário" required></label>' +
        '<label class="fld">Tipo<select name="tipo">' + opts(TIPOS_REC, 'Salário') + '</select></label>' +
        '<label class="fld">Valor (R$)<input name="valor" type="text" inputmode="decimal" placeholder="0,00" required></label>' +
        '<label class="fld">Data<input name="data" type="date" value="' + dataPadrao(ui.mes) + '"></label>' +
        '<label class="chk"><input type="checkbox" name="fixa"> Repetir todo mês</label>' +
        '<button class="btn" type="submit">Adicionar receita</button></form>' + msgBox() +
        '<div class="note">Marque "Repetir todo mês" para o salário e outras entradas fixas: elas aparecem automaticamente nos próximos meses.</div></section>' +
      '<div class="grid g2">' +
        '<section class="card"><h2>De onde veio o dinheiro</h2><div class="big" style="font-size:32px;color:#2EE59D">' + fmt(k.totRec) + '</div>' +
          '<div class="mut sm">' + fmt(fixasRec) + ' de receitas fixas e ' + fmt(k.totRec - fixasRec) + ' de outras entradas</div>' +
          porTipo.map(function (x) { return '<div style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between;font-size:14px"><span style="color:#C9D5E2">' + x.t + '</span><span class="num" style="font-weight:600">' + fmt(x.total) + '</span></div><div class="bar"><div style="width:' + Math.round(x.total / k.totRec * 100) + '%;background:#2EE59D"></div></div></div>'; }).join('') +
        '</section>' +
        '<section class="card" style="gap:4px"><h2 style="margin-bottom:10px">Receitas de ' + nomeMes(ui.mes) + '</h2>' +
          (k.rec.length ? k.rec.slice().sort(porData).map(function (r) { return linha(r, 'rec', true); }).join('') : vazioCard('Nenhuma receita neste mês.')) +
        '</section></div></div>';
  }

  function viewFix(k) {
    var pagos = k.fix.filter(function (f) { return f.pago; });
    var comp = k.totRec ? Math.round(k.totFix / k.totRec * 100) : 0;
    var lista = k.fix.slice().sort(function (a, b) { return a.data < b.data ? -1 : 1; }).map(function (f) {
      return '<div class="tx"><button class="paid' + (f.pago ? ' on' : '') + '" data-act="pago" data-id="' + f.fid + '" aria-pressed="' + f.pago + '" aria-label="Marcar ' + esc(f.desc) + ' como ' + (f.pago ? 'não pago' : 'pago') + '">' + (f.pago ? svg(ICON.check, 18, 2.6) : '') + '</button>' +
        '<span class="stripe" style="background:' + CAT[f.cat].cor + '"></span>' +
        '<div class="t"><b>' + esc(f.desc) + '</b><span>' + CAT[f.cat].nome + ' · vence ' + dia(f.data) + ' · ' + (f.pago ? 'pago' : 'a pagar') + '</span></div>' +
        '<div class="num" style="font-weight:700;color:#FF7A52">' + fmt(f.valor) + '</div>' +
        '<button class="del" title="Encerrar a partir deste mês" aria-label="Encerrar gasto fixo" data-act="endfix" data-id="' + f.fid + '">×</button></div>';
    }).join('');
    return '<div class="stack">' +
      '<section class="card"><h2>Cadastrar gasto fixo</h2><form class="form" data-form="fix" autocomplete="off">' +
        '<label class="fld wide">Descrição<input name="desc" type="text" placeholder="Ex.: Aluguel, internet, escola" required></label>' +
        '<label class="fld">Categoria<select name="cat">' + opts(CATS, 'moradia') + '</select></label>' +
        '<label class="fld">Valor mensal (R$)<input name="valor" type="text" inputmode="decimal" placeholder="0,00" required></label>' +
        '<label class="fld">Dia do vencimento<input name="dia" type="number" min="1" max="31" value="10"></label>' +
        '<label class="fld">A partir de<input name="inicio" type="month" value="' + ui.mes + '"></label>' +
        '<button class="btn coral" type="submit">Adicionar gasto fixo</button></form>' + msgBox() +
        '<div class="note">Gastos fixos se repetem todo mês automaticamente. Para parar um gasto, use o × e ele é encerrado a partir do mês aberto, sem apagar o histórico.</div></section>' +
      '<div class="grid g4">' +
        '<div class="card kpi"><div class="lbl">Total de fixos no mês</div><div class="big" style="color:#FF7A52">' + fmt(k.totFix) + '</div><div class="mut sm">' + k.fix.length + ' compromissos</div></div>' +
        '<div class="card kpi"><div class="lbl">Já pago</div><div class="big" style="color:#2EE59D">' + fmt(soma(pagos)) + '</div><div class="mut sm">' + pagos.length + ' de ' + k.fix.length + '</div></div>' +
        '<div class="card kpi"><div class="lbl">A pagar</div><div class="big">' + fmt(k.totFix - soma(pagos)) + '</div><div class="mut sm">' + (k.fix.length - pagos.length) + ' pendentes</div></div>' +
        '<div class="card kpi"><div class="lbl">Comprometimento da renda</div><div class="big" style="color:' + (comp <= 50 ? '#E9C46A' : '#FF7A52') + '">' + comp + '%</div><div class="bar" style="height:6px;margin-top:6px"><div style="width:' + Math.min(100, comp) + '%;background:' + (comp <= 50 ? '#E9C46A' : '#FF7A52') + '"></div></div></div>' +
      '</div>' +
      '<section class="card" style="gap:4px"><h2 style="margin-bottom:10px">Gastos fixos de ' + nomeMes(ui.mes) + '</h2><div class="mut sm" style="margin-bottom:8px">Toque no quadrado para marcar como pago.</div>' + (lista || vazioCard('Nenhum gasto fixo cadastrado para este mês.')) + '</section>' +
    '</div>';
  }

  function viewVar(k) {
    var cats = porCategoria(k.vari, k.totVar);
    var todas = porCategoria(k.fix.concat(k.vari), k.totDesp);
    var totOrc = CATS.reduce(function (a, c) { return a + c.orc; }, 0);
    return '<div class="stack">' +
      '<section class="card"><h2>Lançar gasto variável</h2><form class="form" data-form="var" autocomplete="off">' +
        '<label class="fld wide">Descrição<input name="desc" type="text" placeholder="Ex.: Supermercado" required></label>' +
        '<label class="fld">Categoria<select name="cat">' + opts(CATS, 'alimentacao') + '</select></label>' +
        '<label class="fld">Valor (R$)<input name="valor" type="text" inputmode="decimal" placeholder="0,00" required></label>' +
        '<label class="fld">Data<input name="data" type="date" value="' + dataPadrao(ui.mes) + '"></label>' +
        '<label class="fld">Pagamento<select name="pag">' + opts(PAGS, 'Pix') + '</select></label>' +
        '<button class="btn coral" type="submit">Adicionar gasto</button></form>' + msgBox() + '</section>' +
      '<div class="grid g2">' +
        '<section class="card"><h2>Variáveis por categoria</h2>' + donut(cats, k.totVar) + '</section>' +
        '<section class="card"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap"><h2>Orçamento do mês</h2><span class="mut sm">' + fmt(k.totDesp) + ' de ' + fmt(totOrc) + ' (fixos + variáveis)</span></div>' +
          (todas.length ? todas.map(function (r) {
            var over = r.uso > 1;
            return '<div style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between;gap:8px;font-size:14px"><span style="display:flex;align-items:center;gap:8px;color:#C9D5E2"><span class="dot" style="background:' + r.c.cor + '"></span>' + r.c.nome + '</span><span class="num"><strong>' + fmt(r.total) + '</strong> <span class="mut">/ ' + fmt(r.c.orc) + '</span></span></div>' +
              '<div class="bar"><div style="width:' + Math.min(100, Math.round(r.uso * 100)) + '%;background:' + (over ? '#FF9B7A' : r.c.cor) + '"></div></div>' +
              (over ? '<div style="font-size:12px;color:#FF9B7A">Passou ' + fmt(r.total - r.c.orc) + ' do orçamento</div>' : '') + '</div>';
          }).join('') : vazioCard('Sem gastos neste mês.')) +
        '</section></div>' +
      '<section class="card" style="gap:4px"><h2 style="margin-bottom:10px">Gastos variáveis de ' + nomeMes(ui.mes) + '</h2>' +
        (k.vari.length ? k.vari.slice().sort(porData).map(function (d) { return linha(d, 'desp', true); }).join('') : vazioCard('Nenhum gasto variável neste mês.')) +
      '</section></div>';
  }

  function viewRel() {
    var ano = ui.mes.slice(0, 4);
    var meses = []; for (var i = 1; i <= 12; i++) { var m = ano + '-' + pad(i); var r = doMes(m); if (r.temDados || m <= MES_ATUAL) meses.push(r); }
    meses = meses.filter(function (r) { return r.temDados; });
    if (!meses.length) return '<section class="card">' + vazioCard('Ainda não há lançamentos em ' + ano + '.') + '</section>';
    var T = meses.reduce(function (a, r) { a.rec += r.totRec; a.fix += r.totFix; a.vari += r.totVar; return a; }, { rec: 0, fix: 0, vari: 0 });
    var desp = T.fix + T.vari, saldo = T.rec - desp, n = meses.length;
    var melhor = meses.slice().sort(function (a, b) { return b.saldo - a.saldo; })[0];
    var maiorGasto = meses.slice().sort(function (a, b) { return b.totDesp - a.totDesp; })[0];
    var todasDesp = []; meses.forEach(function (r) { todasDesp = todasDesp.concat(r.fix, r.vari); });
    var cats = porCategoria(todasDesp, desp);
    var linhas = meses.map(function (r) {
      return '<tr><th scope="row"><button class="lnk" data-act="mes" data-m="' + r.m + '">' + MESES[+r.m.slice(5, 7) - 1] + '</button></th><td class="num">' + fmt(r.totRec) + '</td><td class="num">' + fmt(r.totFix) + '</td><td class="num">' + fmt(r.totVar) + '</td><td class="num" style="color:' + (r.saldo >= 0 ? '#2EE59D' : '#FF9B7A') + '">' + fmt(r.saldo) + '</td><td class="num">' + r.taxa + '%</td></tr>';
    }).join('');
    return '<div class="stack">' +
      '<div class="grid g4">' +
        '<div class="card kpi"><div class="lbl">Receitas em ' + ano + '</div><div class="big" style="color:#2EE59D">' + fmt(T.rec) + '</div><div class="mut sm">média de ' + fmt(T.rec / n) + ' por mês</div></div>' +
        '<div class="card kpi"><div class="lbl">Gastos em ' + ano + '</div><div class="big" style="color:#FF9B7A">' + fmt(desp) + '</div><div class="mut sm">' + Math.round(T.fix / desp * 100) + '% fixos · ' + Math.round(T.vari / desp * 100) + '% variáveis</div></div>' +
        '<div class="card green kpi"><div class="lbl">Sobra acumulada</div><div class="big">' + fmt(saldo) + '</div><div class="mut sm">' + (T.rec ? Math.round(saldo / T.rec * 100) : 0) + '% da renda do ano</div></div>' +
        '<div class="card kpi"><div class="lbl">Melhor mês</div><div class="big" style="color:#E9C46A">' + MESES[+melhor.m.slice(5, 7) - 1] + '</div><div class="mut sm">sobrou ' + fmt(melhor.saldo) + ' · maior gasto em ' + MESES[+maiorGasto.m.slice(5, 7) - 1].toLowerCase() + '</div></div>' +
      '</div>' +
      '<section class="card"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;align-items:center"><h2>Mês a mês em ' + ano + '</h2><button class="btn dark" style="width:auto" data-act="csv">Exportar planilha (CSV)</button></div>' +
        barrasMeses(meses, 190) +
        '<div class="tbl"><table><thead><tr><th scope="col">Mês</th><th scope="col">Receitas</th><th scope="col">Fixos</th><th scope="col">Variáveis</th><th scope="col">Saldo</th><th scope="col">Poupança</th></tr></thead><tbody>' + linhas +
        '</tbody><tfoot><tr><th scope="row">Total</th><td class="num">' + fmt(T.rec) + '</td><td class="num">' + fmt(T.fix) + '</td><td class="num">' + fmt(T.vari) + '</td><td class="num">' + fmt(saldo) + '</td><td class="num">' + (T.rec ? Math.round(saldo / T.rec * 100) : 0) + '%</td></tr></tfoot></table></div>' +
        '<div class="note">Toque no nome do mês para abrir os lançamentos dele.</div></section>' +
      '<div class="grid g2">' +
        '<section class="card"><h2>Gastos do ano por categoria</h2>' + donut(cats, desp) + '</section>' +
        '<section class="card"><h2>Fixos x variáveis</h2>' +
          '<div class="alloc"><div style="width:' + (T.fix / desp * 100) + '%;background:#FF7A52"></div><div style="width:' + (T.vari / desp * 100) + '%;background:#FFC2AE"></div></div>' +
          '<div class="grid gs"><div><div class="mut sm">Fixos no ano</div><div class="num" style="font-size:22px;font-weight:700;color:#FF7A52">' + fmt(T.fix) + '</div><div class="mut sm">' + fmt(T.fix / n) + ' por mês</div></div>' +
          '<div><div class="mut sm">Variáveis no ano</div><div class="num" style="font-size:22px;font-weight:700;color:#FFC2AE">' + fmt(T.vari) + '</div><div class="mut sm">' + fmt(T.vari / n) + ' por mês</div></div></div>' +
          '<div class="ins"><span class="dot" style="background:#E9C46A"></span><div>Regra 50-30-20: até 50% da renda em gastos essenciais, 30% em estilo de vida e 20% guardados. Seus fixos ficaram em ' + (T.rec ? Math.round(T.fix / T.rec * 100) : 0) + '% da renda e você guardou ' + (T.rec ? Math.round(saldo / T.rec * 100) : 0) + '%.</div></div>' +
        '</section></div></div>';
  }

  function viewInv(k) {
    var sobra = Math.max(0, k.saldo);
    var aloc = [['Reserva de emergência', 40, '#2EE59D'], ['Renda fixa', 35, '#60A5FA'], ['Renda variável', 25, '#E9C46A']];
    var pf = PERFIS[ui.simPerfil] || PERFIS.moderado;
    var aporte = parse(ui.simAporte), n = Number(ui.simAnos) * 12, i = Math.pow(1 + pf.taxa, 1 / 12) - 1;
    var final = aporte * ((Math.pow(1 + i, n) - 1) / i), investido = aporte * n;
    function cor(nv) { return nv === 1 ? '#2EE59D' : nv === 2 ? '#FBBF24' : '#FF9B7A'; }
    return '<div class="stack">' +
      '<section class="card green" style="gap:18px"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:16px;align-items:flex-end">' +
        '<div><div class="lbl" style="font-size:14px">Disponível para investir em ' + nomeMes(ui.mes) + '</div><div class="big" style="font-size:36px;margin-top:6px">' + fmt(k.saldo) + '</div></div>' +
        '<div style="font-size:14px;color:#A9C9BA;max-width:420px;line-height:1.5">Sugestão do Jarvis para dividir a sobra, começando pela reserva de emergência.</div></div>' +
        '<div class="alloc">' + aloc.map(function (a) { return '<div style="width:' + a[1] + '%;background:' + a[2] + '"></div>'; }).join('') + '</div>' +
        '<div class="grid gs">' + aloc.map(function (a) { return '<div style="display:flex;gap:10px"><span class="dot" style="margin-top:5px;background:' + a[2] + '"></span><div><div style="font-size:14px;color:#C9D5E2">' + a[0] + ' · ' + a[1] + '%</div><div class="num" style="font-size:18px;font-weight:700">' + fmt(sobra * a[1] / 100) + '</div></div></div>'; }).join('') + '</div>' +
      '</section>' +
      '<h2 style="font-size:20px">Opções de investimento</h2>' +
      '<div class="grid g3">' + OPCOES.map(function (o) {
        var c = cor(o.n);
        return '<article class="card" style="gap:12px"><span class="tag" style="align-self:flex-start">' + o.tipo + '</span><h3>' + o.nome + '</h3>' +
          '<p style="margin:0;font-size:14px;line-height:1.5;color:#A9B8C8">' + o.desc + '</p>' +
          '<div style="display:flex;flex-wrap:wrap;gap:18px;font-size:13px;margin-top:auto"><div><div class="mut">Risco</div><div class="risk"><i style="background:' + c + '"></i><i' + (o.n >= 2 ? ' style="background:' + c + '"' : '') + '></i><i' + (o.n >= 3 ? ' style="background:' + c + '"' : '') + '></i><span style="margin-left:4px;color:#C9D5E2">' + o.risco + '</span></div></div>' +
          '<div><div class="mut">Liquidez</div><div style="margin-top:2px;color:#C9D5E2">' + o.liq + '</div></div></div>' +
          '<button class="btn dark" data-act="perfil" data-p="' + o.p + '">Simular perfil ' + PERFIS[o.p].nome + '</button></article>';
      }).join('') + '</div>' +
      '<section class="card" id="simulador" style="gap:18px"><h2>Simulador de investimento</h2><form class="form" data-form="sim">' +
        '<label class="fld">Aporte mensal (R$)<input name="aporte" type="text" inputmode="decimal" value="' + esc(ui.simAporte) + '"></label>' +
        '<label class="fld">Prazo<select name="anos">' + [['1', '1 ano'], ['3', '3 anos'], ['5', '5 anos'], ['10', '10 anos'], ['20', '20 anos']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === ui.simAnos ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
        '<label class="fld">Perfil<select name="perfil">' + Object.keys(PERFIS).map(function (p) { return '<option value="' + p + '"' + (p === ui.simPerfil ? ' selected' : '') + '>' + PERFIS[p].nome + ' · ' + Math.round(PERFIS[p].taxa * 100) + '% a.a.</option>'; }).join('') + '</select></label>' +
      '</form>' +
      '<div class="grid gs">' +
        '<div class="box"><div class="mut sm">Você investe</div><div class="num" style="font-size:22px;font-weight:700;margin-top:4px">' + fmt(investido) + '</div></div>' +
        '<div class="box"><div class="mut sm">Rendimento estimado</div><div class="num" style="font-size:22px;font-weight:700;margin-top:4px;color:#E9C46A">' + fmt(final - investido) + '</div></div>' +
        '<div class="box g"><div style="font-size:13px;color:#9CCBB5">Valor no fim do prazo</div><div class="num" style="font-size:22px;font-weight:700;margin-top:4px;color:#2EE59D">' + fmt(final) + '</div></div>' +
      '</div><div class="note">Taxas ilustrativas, antes de impostos. Não é recomendação de investimento.</div></section></div>';
  }

  var TITULOS = { dash: ['Visão geral', 'Resumo do mês'], rec: ['Entradas', 'Receitas'], fix: ['Compromissos do mês', 'Gastos fixos'], vari: ['Dia a dia', 'Gastos variáveis'], rel: ['Análise', 'Relatórios'], inv: ['Faça o dinheiro trabalhar', 'Investimentos'] };
  var NAV = [['dash', 'Visão geral', ICON.dash], ['rec', 'Receitas', ICON.down], ['fix', 'Gastos fixos', ICON.fixo], ['vari', 'Gastos variáveis', ICON.vari], ['rel', 'Relatórios', ICON.rel], ['inv', 'Investimentos', ICON.inv]];

  function render() {
    var k = doMes(ui.mes);
    var views = { rec: viewRec, fix: viewFix, vari: viewVar, rel: viewRel, inv: viewInv };
    var body = (views[ui.tab] || viewDash)(k);
    var rel = ui.tab === 'rel';
    var seletor = rel
      ? '<div class="msel"><button data-act="ano" data-d="-1" aria-label="Ano anterior">' + svg(ICON.prev) + '</button><span>' + ui.mes.slice(0, 4) + '</span><button data-act="ano" data-d="1" aria-label="Próximo ano">' + svg(ICON.next) + '</button></div>'
      : '<div class="msel"><button data-act="mesd" data-d="-1" aria-label="Mês anterior">' + svg(ICON.prev) + '</button><span>' + nomeMes(ui.mes) + '</span><button data-act="mesd" data-d="1" aria-label="Próximo mês">' + svg(ICON.next) + '</button></div>';
    document.getElementById('app').innerHTML =
      '<div class="shell"><aside class="side">' +
        '<div class="brand"><svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="12" fill="#2EE59D"/><path d="M11 25l6-6 4 4 8-9" fill="none" stroke="#06231A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg><div><b>Jarvis</b><small>finanças pessoais</small></div></div>' +
        '<nav class="nav" aria-label="Seções">' + NAV.map(function (n) { return '<button data-act="tab" data-tab="' + n[0] + '"' + (ui.tab === n[0] ? ' class="on" aria-current="page"' : '') + '>' + svg(n[2]) + n[1] + '</button>'; }).join('') + '</nav>' +
        '<div class="patr"><div class="k">Saldo de ' + MESES[+ui.mes.slice(5, 7) - 1].toLowerCase() + '</div><div class="num" style="font-size:24px;font-weight:700;margin-top:6px">' + fmt(k.saldo) + '</div><div style="font-size:13px;color:#2EE59D;margin-top:4px">' + k.taxa + '% da renda guardada</div>' +
        '</div>' +
      '</aside><main>' +
        '<header class="top"><div><div class="mut" style="font-size:14px">' + TITULOS[ui.tab][0] + '</div><h1>' + TITULOS[ui.tab][1] + '</h1></div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center">' + seletor + (ui.mes !== MES_ATUAL ? '<button class="chip" data-act="hoje">Ir para o mês atual</button>' : '') + '</div></header>' +
        body + '<footer class="foot"><span>Seus dados ficam salvos neste navegador.</span><button class="mini" data-act="zerar">Começar do zero</button><button class="mini" data-act="reset">Restaurar dados de exemplo</button></footer></main></div>';
  }

  /* ---------- ações ---------- */
  function baixarCSV() {
    var ano = ui.mes.slice(0, 4), rows = [['Data', 'Tipo', 'Descrição', 'Categoria', 'Valor']];
    for (var i = 1; i <= 12; i++) {
      var r = doMes(ano + '-' + pad(i));
      r.rec.forEach(function (x) { rows.push([x.data, x.fixa ? 'Receita fixa' : 'Receita', x.desc, x.tipo, x.valor]); });
      r.fix.forEach(function (x) { rows.push([x.data, 'Gasto fixo', x.desc, CAT[x.cat].nome, -x.valor]); });
      r.vari.forEach(function (x) { rows.push([x.data, 'Gasto variável', x.desc, CAT[x.cat].nome, -x.valor]); });
    }
    var csv = '﻿' + rows.map(function (l) { return l.map(function (c) { return typeof c === 'number' ? String(c).replace('.', ',') : '"' + String(c).replace(/"/g, '""') + '"'; }).join(';'); }).join('\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'jarvis-' + ano + '.csv'; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var a = b.getAttribute('data-act'), id = Number(b.getAttribute('data-id'));
    if (a === 'tab') { ui.tab = b.getAttribute('data-tab'); ui.msg = ''; render(); window.scrollTo(0, 0); return; }
    if (a === 'mesd') { ui.mes = addMeses(ui.mes, +b.getAttribute('data-d')); ui.msg = ''; }
    else if (a === 'ano') { ui.mes = addMeses(ui.mes, 12 * +b.getAttribute('data-d')); }
    else if (a === 'hoje') { ui.mes = MES_ATUAL; }
    else if (a === 'mes') { ui.mes = b.getAttribute('data-m'); ui.tab = 'dash'; window.scrollTo(0, 0); }
    else if (a === 'del') { var key = b.getAttribute('data-k'); dados[key] = dados[key].filter(function (x) { return x.id !== id; }); salvar(); }
    else if (a === 'endfix') {
      var f = dados.fixas.filter(function (x) { return x.id === id; })[0]; if (!f) return;
      if (!confirm('Encerrar "' + f.desc + '" a partir de ' + nomeMes(ui.mes) + '? Os meses anteriores continuam no histórico.')) return;
      if (f.inicio >= ui.mes) dados.fixas = dados.fixas.filter(function (x) { return x.id !== id; }); else f.fim = addMeses(ui.mes, -1);
      salvar();
    }
    else if (a === 'pago') { var l = dados.pagos[ui.mes] = dados.pagos[ui.mes] || []; var p = l.indexOf(id); if (p >= 0) l.splice(p, 1); else l.push(id); salvar(); }
    else if (a === 'perfil') { ui.simPerfil = b.getAttribute('data-p'); render(); var s = document.getElementById('simulador'); if (s) s.scrollIntoView({ behavior: 'smooth' }); return; }
    else if (a === 'csv') { baixarCSV(); return; }
    else if (a === 'reset') { if (!confirm('Apagar seus lançamentos e voltar aos dados de exemplo?')) return; dados = exemplo(); salvar(); }
    else if (a === 'zerar') { if (!confirm('Apagar todos os lançamentos para começar com os seus dados?')) return; dados = vazio(); salvar(); ui.mes = MES_ATUAL; ui.tab = 'rec'; ui.msg = 'Tudo limpo. Comece lançando seu salário e marque "Repetir todo mês".'; }
    render();
  });

  document.addEventListener('submit', function (e) {
    var f = e.target, tipo = f.getAttribute('data-form'); if (!tipo) return;
    e.preventDefault();
    if (tipo === 'sim') return;
    var fd = new FormData(f), desc = String(fd.get('desc') || '').trim(), valor = parse(fd.get('valor'));
    if (!desc || valor <= 0) { ui.msg = 'Preencha a descrição e um valor maior que zero.'; render(); return; }
    var data = String(fd.get('data') || dataPadrao(ui.mes)), mesL = data.slice(0, 7), aviso = '';
    if (tipo === 'rec' && fd.get('fixa')) {
      dados.fixas.push({ id: dados.nextId++, kind: 'rec', desc: desc, tipo: fd.get('tipo'), valor: valor, dia: +data.slice(8, 10), inicio: mesL, fim: null });
      ui.msg = 'Receita fixa adicionada: entra todo mês a partir de ' + nomeMes(mesL) + '.';
    } else if (tipo === 'rec') {
      dados.receitas.push({ id: dados.nextId++, desc: desc, tipo: fd.get('tipo'), valor: valor, data: data });
      ui.msg = 'Receita adicionada.';
    } else if (tipo === 'fix') {
      var ini = /^\d{4}-\d{2}$/.test(String(fd.get('inicio'))) ? String(fd.get('inicio')) : ui.mes;
      dados.fixas.push({ id: dados.nextId++, kind: 'desp', desc: desc, cat: fd.get('cat'), valor: valor, dia: Math.min(31, Math.max(1, parseInt(fd.get('dia'), 10) || 1)), inicio: ini, fim: null });
      ui.msg = 'Gasto fixo adicionado: aparece todo mês a partir de ' + nomeMes(ini) + '.'; mesL = ini;
    } else {
      dados.despesas.push({ id: dados.nextId++, desc: desc, cat: fd.get('cat'), valor: valor, data: data, pag: fd.get('pag') });
      ui.msg = 'Gasto adicionado.';
    }
    if (mesL > ui.mes || (tipo !== 'fix' && mesL !== ui.mes)) { aviso = ' Abrindo ' + nomeMes(mesL) + '.'; ui.mes = mesL; }
    ui.msg += aviso;
    salvar(); render();
  });

  document.addEventListener('change', function (e) {
    var f = e.target.form; if (!f || f.getAttribute('data-form') !== 'sim') return;
    var fd = new FormData(f); ui.simAporte = fd.get('aporte'); ui.simAnos = fd.get('anos'); ui.simPerfil = fd.get('perfil'); render();
  });

  render();
})();
