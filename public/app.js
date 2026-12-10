(function () {
  'use strict';

  var STORAGE_KEY = 'jarvis-financas-v1';
  var HOJE = new Date().toISOString().slice(0, 10);

  var CATS = [
    { id: 'moradia', nome: 'Moradia', cor: '#60A5FA', orc: 2700 },
    { id: 'alimentacao', nome: 'Alimentação', cor: '#2EE59D', orc: 1300 },
    { id: 'transporte', nome: 'Transporte', cor: '#FBBF24', orc: 700 },
    { id: 'saude', nome: 'Saúde', cor: '#F472B6', orc: 500 },
    { id: 'lazer', nome: 'Lazer', cor: '#A78BFA', orc: 500 },
    { id: 'educacao', nome: 'Educação', cor: '#22D3EE', orc: 500 },
    { id: 'assinaturas', nome: 'Assinaturas', cor: '#FB923C', orc: 250 },
    { id: 'outros', nome: 'Outros', cor: '#94A3B8', orc: 400 }
  ];
  var CAT = {}; CATS.forEach(function (c) { CAT[c.id] = c; });
  var TIPOS_REC = ['Salário', 'Freelance', 'Rendimentos', 'Vendas', 'Outros'];
  var PAGS = ['Pix', 'Débito', 'Crédito', 'Boleto', 'Dinheiro'];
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
  var HIST = [['Jul', 9800, 7100], ['Ago', 10200, 6900], ['Set', 9900, 7400], ['Out', 10600, 6800], ['Nov', 10400, 7200]];

  function exemplo() {
    return {
      receitas: [
        { id: 1, desc: 'Salário', tipo: 'Salário', valor: 8500, data: '2026-12-05' },
        { id: 2, desc: 'Projeto de site (freelance)', tipo: 'Freelance', valor: 1800, data: '2026-12-08' },
        { id: 3, desc: 'Rendimento do CDB', tipo: 'Rendimentos', valor: 320, data: '2026-12-01' },
        { id: 4, desc: 'Venda de bicicleta usada', tipo: 'Vendas', valor: 450, data: '2026-12-03' }
      ],
      despesas: [
        { id: 11, desc: 'Aluguel', cat: 'moradia', valor: 2100, data: '2026-12-05', pag: 'Pix' },
        { id: 12, desc: 'Condomínio e luz', cat: 'moradia', valor: 500, data: '2026-12-06', pag: 'Boleto' },
        { id: 13, desc: 'Supermercado', cat: 'alimentacao', valor: 980, data: '2026-12-07', pag: 'Débito' },
        { id: 14, desc: 'Restaurantes e delivery', cat: 'alimentacao', valor: 470, data: '2026-12-09', pag: 'Crédito' },
        { id: 15, desc: 'Combustível', cat: 'transporte', valor: 420, data: '2026-12-04', pag: 'Crédito' },
        { id: 16, desc: 'Apps de transporte', cat: 'transporte', valor: 200, data: '2026-12-08', pag: 'Crédito' },
        { id: 17, desc: 'Plano de saúde', cat: 'saude', valor: 380, data: '2026-12-02', pag: 'Boleto' },
        { id: 18, desc: 'Cinema e show', cat: 'lazer', valor: 540, data: '2026-12-06', pag: 'Crédito' },
        { id: 19, desc: 'Curso de inglês', cat: 'educacao', valor: 450, data: '2026-12-03', pag: 'Pix' },
        { id: 20, desc: 'Streaming e apps', cat: 'assinaturas', valor: 210, data: '2026-12-01', pag: 'Crédito' },
        { id: 21, desc: 'Presentes de Natal', cat: 'outros', valor: 300, data: '2026-12-09', pag: 'Pix' }
      ],
      nextId: 100
    };
  }

  function carregar() {
    try {
      var d = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (d && Array.isArray(d.receitas) && Array.isArray(d.despesas)) return d;
    } catch (e) { /* ignora */ }
    return exemplo();
  }

  var dados = carregar();
  var ui = { tab: 'dash', msg: '', simAporte: '1500', simAnos: '5', simPerfil: 'moderado' };

  function salvar() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(dados)); } catch (e) { /* ignora */ } }

  function fmt(v) { return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
  function dia(d) { return d.slice(8, 10) + '/' + d.slice(5, 7); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function parse(t) {
    var s = String(t).replace(/\s|R\$/g, '');
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    var n = parseFloat(s); return isNaN(n) ? 0 : n;
  }
  function soma(l) { return l.reduce(function (a, x) { return a + x.valor; }, 0); }
  function porData(a, b) { return a.data < b.data ? 1 : -1; }

  var ICON = {
    dash: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z',
    down: 'M12 5v14M5 12l7 7 7-7',
    up: 'M12 19V5M5 12l7-7 7 7',
    inv: 'M3 17l6-6 4 4 8-8M14 7h7v7'
  };
  function svg(d, size, w) { return '<svg width="' + (size || 20) + '" height="' + (size || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>'; }

  function calc() {
    var totRec = soma(dados.receitas), totDesp = soma(dados.despesas), saldo = totRec - totDesp;
    var resumo = CATS.map(function (c) {
      var total = soma(dados.despesas.filter(function (d) { return d.cat === c.id; }));
      var uso = total / c.orc;
      return { c: c, total: total, pct: totDesp ? Math.round(total / totDesp * 100) : 0, uso: uso };
    }).sort(function (a, b) { return b.total - a.total; });
    var taxa = totRec ? Math.round(saldo / totRec * 100) : 0;
    return { totRec: totRec, totDesp: totDesp, saldo: saldo, resumo: resumo, taxa: taxa };
  }

  function txRow(t, tipo, comDel) {
    var rec = tipo === 'rec';
    var sub = rec ? t.tipo : CAT[t.cat].nome + (comDel ? ' · ' + t.pag : '');
    var left = comDel && !rec
      ? '<span class="stripe" style="background:' + CAT[t.cat].cor + '"></span>'
      : '<span class="i" style="background:' + (rec ? '#11281F' : '#2A1712') + ';color:' + (rec ? '#2EE59D' : '#FF9B7A') + '">' + svg(rec ? ICON.down : ICON.up, 18, 2.2) + '</span>';
    var valor = comDel ? fmt(t.valor) : (rec ? '+ ' : '− ') + fmt(t.valor);
    return '<div class="tx">' + left +
      '<div class="t"><b>' + esc(t.desc) + '</b><span>' + esc(sub) + ' · ' + dia(t.data) + '</span></div>' +
      '<div class="num" style="font-weight:700;color:' + (rec ? '#2EE59D' : '#FF9B7A') + '">' + valor + '</div>' +
      (comDel ? '<button class="del" aria-label="Remover lançamento" data-act="del" data-k="' + (rec ? 'receitas' : 'despesas') + '" data-id="' + t.id + '">×</button>' : '') +
      '</div>';
  }

  function viewDash(k) {
    var C = 2 * Math.PI * 70, acc = 0, segs = '';
    k.resumo.forEach(function (r) {
      if (!r.total) return;
      var len = r.total / k.totDesp * C;
      segs += '<circle cx="90" cy="90" r="70" fill="none" stroke="' + r.c.cor + '" stroke-width="22" stroke-dasharray="' + Math.max(0, len - 2).toFixed(2) + ' ' + C.toFixed(2) + '" stroke-dashoffset="' + (-acc).toFixed(2) + '" transform="rotate(-90 90 90)"/>';
      acc += len;
    });
    var legend = k.resumo.map(function (r) {
      return '<div class="legend"><span class="dot" style="background:' + r.c.cor + '"></span><span class="n">' + r.c.nome + '</span><span class="mut">' + r.pct + '%</span><span class="v num">' + fmt(r.total) + '</span></div>';
    }).join('');
    var hist = HIST.concat([['Dez', k.totRec, k.totDesp]]);
    var max = Math.max.apply(null, hist.map(function (h) { return Math.max(h[1], h[2]); }).concat([1]));
    var bars = hist.map(function (h) {
      return '<div class="m" title="' + h[0] + ': receitas ' + fmt(h[1]) + ', despesas ' + fmt(h[2]) + '"><div style="height:' + Math.round(h[1] / max * 180) + 'px;background:#2EE59D"></div><div style="height:' + Math.round(h[2] / max * 180) + 'px;background:#FF9B7A"></div></div>';
    }).join('');
    var labels = hist.map(function (h) { return '<div>' + h[0] + '</div>'; }).join('');
    var media = hist.reduce(function (a, h) { return a + h[1] - h[2]; }, 0) / hist.length;

    var ins = [], top = k.resumo[0];
    if (top && top.total) ins.push([top.c.cor, top.c.nome + ' leva ' + top.pct + '% das suas despesas este mês (' + fmt(top.total) + ').']);
    k.resumo.filter(function (r) { return r.uso > 1; }).forEach(function (r) { ins.push(['#FF9B7A', r.c.nome + ' passou ' + fmt(r.total - r.c.orc) + ' do orçamento. Vale rever esses gastos na próxima semana.']); });
    ins.push(['#E9C46A', k.taxa >= 20 ? 'Você guardou ' + k.taxa + '% da renda, acima da meta de 20%. Ótimo mês para investir a sobra.' : 'Você guardou ' + k.taxa + '% da renda. A meta saudável é pelo menos 20%.']);

    var recentes = dados.receitas.map(function (r) { return { t: r, k: 'rec' }; })
      .concat(dados.despesas.map(function (d) { return { t: d, k: 'desp' }; }))
      .sort(function (a, b) { return porData(a.t, b.t); }).slice(0, 6)
      .map(function (x) { return txRow(x.t, x.k, false); }).join('');

    return '<div class="stack">' +
      '<div class="grid g4">' +
        '<div class="card green kpi"><div class="lbl">Saldo do mês</div><div class="big">' + fmt(k.saldo) + '</div><div class="mut" style="font-size:13px">o que sobrou depois das despesas</div></div>' +
        '<div class="card kpi"><div class="lbl">Receitas</div><div class="big" style="color:#2EE59D">' + fmt(k.totRec) + '</div><div class="mut" style="font-size:13px">' + dados.receitas.length + ' lançamentos</div></div>' +
        '<div class="card kpi"><div class="lbl">Despesas</div><div class="big" style="color:#FF9B7A">' + fmt(k.totDesp) + '</div><div class="mut" style="font-size:13px">' + dados.despesas.length + ' lançamentos</div></div>' +
        '<div class="card kpi"><div class="lbl">Taxa de poupança</div><div class="big" style="color:#E9C46A">' + k.taxa + '%</div><div class="bar" style="height:6px;margin-top:6px"><div style="width:' + Math.max(0, Math.min(100, k.taxa)) + '%;background:#E9C46A"></div></div></div>' +
      '</div>' +
      '<div class="grid g2">' +
        '<section class="card"><h2>Para onde vai seu dinheiro</h2><div style="display:flex;flex-wrap:wrap;align-items:center;gap:24px">' +
          '<div class="donut"><svg width="180" height="180" viewBox="0 0 180 180" role="img" aria-label="Despesas por categoria"><circle cx="90" cy="90" r="70" fill="none" stroke="#16202B" stroke-width="22"/>' + segs + '</svg>' +
          '<div class="c"><div class="mut" style="font-size:12px">gasto total</div><div class="num" style="font-size:16px;font-weight:700">' + fmt(k.totDesp) + '</div></div></div>' +
          '<div style="flex:1 1 220px;min-width:0;display:flex;flex-direction:column;gap:10px">' + legend + '</div></div></section>' +
        '<section class="card"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px"><h2>Receitas x despesas · 6 meses</h2>' +
          '<div style="display:flex;gap:14px;font-size:13px;color:#A9B8C8"><span style="display:flex;align-items:center;gap:6px"><span class="dot" style="background:#2EE59D"></span>Receitas</span><span style="display:flex;align-items:center;gap:6px"><span class="dot" style="background:#FF9B7A"></span>Despesas</span></div></div>' +
          '<div class="chart">' + bars + '</div><div class="months">' + labels + '</div>' +
          '<div style="font-size:14px;color:#A9B8C8">Média de sobra: <strong class="num" style="color:#E8EEF5">' + fmt(media) + '</strong> por mês</div></section>' +
      '</div>' +
      '<div class="grid g2">' +
        '<section class="card navy" style="gap:14px"><div style="display:flex;align-items:center;gap:10px"><span style="color:#E9C46A">' + svg('M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z', 22) + '</span><h2>Jarvis analisou seu mês</h2></div>' +
          ins.map(function (i) { return '<div class="ins"><span class="dot" style="background:' + i[0] + '"></span><div>' + esc(i[1]) + '</div></div>'; }).join('') +
          '<button class="btn ghost" data-act="tab" data-tab="inv">Ver onde investir a sobra</button></section>' +
        '<section class="card" style="gap:4px"><h2 style="margin-bottom:10px">Últimos lançamentos</h2>' + recentes + '</section>' +
      '</div></div>';
  }

  function opts(list, sel) {
    return list.map(function (o) { var v = typeof o === 'string' ? o : o.id, l = typeof o === 'string' ? o : o.nome; return '<option value="' + v + '"' + (v === sel ? ' selected' : '') + '>' + l + '</option>'; }).join('');
  }

  function viewRec(k) {
    var porTipo = TIPOS_REC.map(function (t) { var total = soma(dados.receitas.filter(function (r) { return r.tipo === t; })); return { t: t, total: total }; })
      .filter(function (x) { return x.total > 0; }).sort(function (a, b) { return b.total - a.total; });
    return '<div class="stack">' +
      '<section class="card"><h2>Lançar receita</h2><form class="form" data-form="rec" autocomplete="off">' +
        '<label class="fld wide">Descrição<input name="desc" type="text" placeholder="Ex.: Salário de dezembro" required></label>' +
        '<label class="fld">Tipo<select name="tipo">' + opts(TIPOS_REC, 'Salário') + '</select></label>' +
        '<label class="fld">Valor (R$)<input name="valor" type="text" inputmode="decimal" placeholder="0,00" required></label>' +
        '<label class="fld">Data<input name="data" type="date" value="' + HOJE + '"></label>' +
        '<button class="btn" type="submit">Adicionar receita</button></form><div class="msg" role="status">' + esc(ui.msg) + '</div></section>' +
      '<div class="grid g2">' +
        '<section class="card"><h2>De onde veio o dinheiro</h2><div class="big" style="font-size:32px;color:#2EE59D">' + fmt(k.totRec) + '</div>' +
          porTipo.map(function (x) { return '<div style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between;font-size:14px"><span style="color:#C9D5E2">' + x.t + '</span><span class="num" style="font-weight:600">' + fmt(x.total) + '</span></div><div class="bar"><div style="width:' + Math.round(x.total / k.totRec * 100) + '%;background:#2EE59D"></div></div></div>'; }).join('') +
        '</section>' +
        '<section class="card" style="gap:4px"><h2 style="margin-bottom:10px">Receitas do mês</h2>' +
          (dados.receitas.length ? dados.receitas.slice().sort(porData).map(function (r) { return txRow(r, 'rec', true); }).join('') : '<p class="mut">Nenhuma receita lançada.</p>') +
        '</section></div></div>';
  }

  function viewDesp(k) {
    var totOrc = CATS.reduce(function (a, c) { return a + c.orc; }, 0);
    return '<div class="stack">' +
      '<section class="card"><h2>Lançar despesa</h2><form class="form" data-form="desp" autocomplete="off">' +
        '<label class="fld wide">Descrição<input name="desc" type="text" placeholder="Ex.: Supermercado" required></label>' +
        '<label class="fld">Categoria<select name="cat">' + opts(CATS, 'alimentacao') + '</select></label>' +
        '<label class="fld">Valor (R$)<input name="valor" type="text" inputmode="decimal" placeholder="0,00" required></label>' +
        '<label class="fld">Data<input name="data" type="date" value="' + HOJE + '"></label>' +
        '<label class="fld">Pagamento<select name="pag">' + opts(PAGS, 'Pix') + '</select></label>' +
        '<button class="btn coral" type="submit">Adicionar despesa</button></form><div class="msg" role="status">' + esc(ui.msg) + '</div></section>' +
      '<div class="grid g2">' +
        '<section class="card"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap"><h2>Orçamento por categoria</h2><span class="mut" style="font-size:13px">' + fmt(k.totDesp) + ' de ' + fmt(totOrc) + '</span></div>' +
          k.resumo.map(function (r) {
            var over = r.uso > 1;
            return '<div style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between;gap:8px;font-size:14px"><span style="display:flex;align-items:center;gap:8px;color:#C9D5E2"><span class="dot" style="background:' + r.c.cor + '"></span>' + r.c.nome + '</span><span class="num"><strong>' + fmt(r.total) + '</strong> <span class="mut">/ ' + fmt(r.c.orc) + '</span></span></div>' +
              '<div class="bar"><div style="width:' + Math.min(100, Math.round(r.uso * 100)) + '%;background:' + (over ? '#FF9B7A' : r.c.cor) + '"></div></div>' +
              (over ? '<div style="font-size:12px;color:#FF9B7A">Passou ' + fmt(r.total - r.c.orc) + ' do orçamento</div>' : '') + '</div>';
          }).join('') +
        '</section>' +
        '<section class="card" style="gap:4px"><h2 style="margin-bottom:10px">Despesas do mês</h2>' +
          (dados.despesas.length ? dados.despesas.slice().sort(porData).map(function (d) { return txRow(d, 'desp', true); }).join('') : '<p class="mut">Nenhuma despesa lançada.</p>') +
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
        '<div><div class="lbl" style="font-size:14px">Disponível para investir este mês</div><div class="big" style="font-size:36px;margin-top:6px">' + fmt(k.saldo) + '</div></div>' +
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
        '<div class="box"><div class="mut" style="font-size:13px">Você investe</div><div class="num" style="font-size:22px;font-weight:700;margin-top:4px">' + fmt(investido) + '</div></div>' +
        '<div class="box"><div class="mut" style="font-size:13px">Rendimento estimado</div><div class="num" style="font-size:22px;font-weight:700;margin-top:4px;color:#E9C46A">' + fmt(final - investido) + '</div></div>' +
        '<div class="box g"><div style="font-size:13px;color:#9CCBB5">Valor no fim do prazo</div><div class="num" style="font-size:22px;font-weight:700;margin-top:4px;color:#2EE59D">' + fmt(final) + '</div></div>' +
      '</div><div class="note">Taxas ilustrativas, antes de impostos. Não é recomendação de investimento.</div></section></div>';
  }

  var TITULOS = { dash: ['Olá, bem-vindo de volta', 'Visão geral do mês'], rec: ['Entradas do mês', 'Receitas'], desp: ['Saídas do mês', 'Despesas'], inv: ['Faça o dinheiro trabalhar', 'Investimentos'] };
  var NAV = [['dash', 'Visão geral', ICON.dash], ['rec', 'Receitas', ICON.down], ['desp', 'Despesas', ICON.up], ['inv', 'Investimentos', ICON.inv]];
  var MES = new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  MES = MES.charAt(0).toUpperCase() + MES.slice(1);

  function render() {
    var k = calc();
    var body = ui.tab === 'rec' ? viewRec(k) : ui.tab === 'desp' ? viewDesp(k) : ui.tab === 'inv' ? viewInv(k) : viewDash(k);
    document.getElementById('app').innerHTML =
      '<div class="shell"><aside class="side">' +
        '<div class="brand"><svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="12" fill="#2EE59D"/><path d="M11 25l6-6 4 4 8-9" fill="none" stroke="#06231A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg><div><b>Jarvis</b><small>finanças pessoais</small></div></div>' +
        '<nav class="nav" aria-label="Seções">' + NAV.map(function (n) { return '<button data-act="tab" data-tab="' + n[0] + '"' + (ui.tab === n[0] ? ' class="on" aria-current="page"' : '') + '>' + svg(n[2]) + n[1] + '</button>'; }).join('') + '</nav>' +
        '<div class="patr"><div class="k">Saldo do mês</div><div class="num" style="font-size:24px;font-weight:700;margin-top:6px">' + fmt(k.saldo) + '</div><div style="font-size:13px;color:#2EE59D;margin-top:4px">' + k.taxa + '% da renda guardada</div>' +
        '<button data-act="reset" style="margin-top:12px;background:none;border:0;padding:0;color:#8EA0B4;font-size:12px;text-decoration:underline">Restaurar dados de exemplo</button></div>' +
      '</aside><main>' +
        '<header class="top"><div><div class="mut" style="font-size:14px">' + TITULOS[ui.tab][0] + '</div><h1>' + TITULOS[ui.tab][1] + '</h1></div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:10px"><span class="chip">' + MES + '</span><button class="btn" data-act="tab" data-tab="desp">+ Novo lançamento</button></div></header>' +
        body + '</main></div>';
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var a = b.getAttribute('data-act');
    if (a === 'tab') { ui.tab = b.getAttribute('data-tab'); ui.msg = ''; render(); window.scrollTo(0, 0); }
    else if (a === 'del') { var key = b.getAttribute('data-k'), id = Number(b.getAttribute('data-id')); dados[key] = dados[key].filter(function (x) { return x.id !== id; }); salvar(); render(); }
    else if (a === 'perfil') { ui.simPerfil = b.getAttribute('data-p'); render(); var s = document.getElementById('simulador'); if (s) s.scrollIntoView({ behavior: 'smooth' }); }
    else if (a === 'reset') { if (confirm('Apagar seus lançamentos e voltar aos dados de exemplo?')) { dados = exemplo(); salvar(); render(); } }
  });

  document.addEventListener('submit', function (e) {
    var f = e.target, tipo = f.getAttribute('data-form'); if (!tipo) return;
    e.preventDefault();
    if (tipo === 'sim') return;
    var fd = new FormData(f), desc = String(fd.get('desc') || '').trim(), valor = parse(fd.get('valor')), data = fd.get('data') || HOJE;
    if (!desc || valor <= 0) { ui.msg = 'Preencha a descrição e um valor maior que zero.'; render(); return; }
    if (tipo === 'rec') dados.receitas.push({ id: dados.nextId++, desc: desc, tipo: fd.get('tipo'), valor: valor, data: data });
    else dados.despesas.push({ id: dados.nextId++, desc: desc, cat: fd.get('cat'), valor: valor, data: data, pag: fd.get('pag') });
    salvar(); ui.msg = (tipo === 'rec' ? 'Receita' : 'Despesa') + ' adicionada.'; render();
  });

  document.addEventListener('change', function (e) {
    var f = e.target.form; if (!f || f.getAttribute('data-form') !== 'sim') return;
    var fd = new FormData(f); ui.simAporte = fd.get('aporte'); ui.simAnos = fd.get('anos'); ui.simPerfil = fd.get('perfil'); render();
  });

  render();
})();
