/* Jarvis Finance · motor dos relatórios: { titulo, de, ate, periodo, filtro, kpis, grafico, cols, linhas, chaves, nota }
   Colunas: 't' texto, 'm' dinheiro, 'd' data, 'p' percentual, 'n' número. Transferências não contam como receita nem despesa. */
'use strict';
(function (J) {
  J.RELATORIOS = [['despesas', 'Despesas', 'up'], ['receitas', 'Receitas', 'down'], ['fluxo', 'Fluxo de caixa', 'swap'], ['categoria', 'Por categoria', 'chart'], ['identificacao', 'Por identificação', 'user'], ['forma', 'Por forma de pagamento', 'wallet'], ['cartao', 'Por cartão', 'card'], ['parcelamentos', 'Parcelamentos', 'layers'], ['recorrentes', 'Recorrentes', 'repeat'], ['mensal', 'Evolução mensal', 'trend'], ['anual', 'Evolução anual', 'calendar'], ['metas', 'Metas', 'target']];
  const nomeCat = (d) => J.CAT[d.cat].nome, sit = (d) => (d.pago ? 'Pago' : 'Pendente');
  J.relatorio = (tipo, f) => {
    const fx = J.faixaDados(), de = f.de || fx.ini + '-01', ate = f.ate || J.dataNoMes(fx.fim, 31), meses = J.mesesDe(de.slice(0, 7), ate.slice(0, 7));
    const passa = (t) => (!f.cat || (t.cat && (t.cat === f.cat || J.CAT[t.cat].pai === f.cat))) && (!f.conta || t.pag === f.conta);
    const todos = J.movimentos(de, ate).filter((t) => t.origem !== 'transf' && passa(t)).sort(J.porData), rec = todos.filter(J.ehRec), desp = todos.filter((t) => !J.ehRec(t)), tD = J.soma(desp), tR = J.somaRec(rec);
    const r = { tipo, titulo: 'Relatório: ' + J.RELATORIOS.find((x) => x[0] === tipo)[1].toLowerCase(), de, ate, periodo: `${J.dia(de)}/${de.slice(0, 4)} a ${J.dia(ate)}/${ate.slice(0, 4)}`, filtro: [f.cat && J.CAT[f.cat].nome, f.conta].filter(Boolean).join(', '), kpis: [], cols: [], linhas: [], chaves: null, grafico: '', nota: '' };
    const ver = (itens, nome) => `data-act="ver" data-chaves="${itens.map(J.chaveMov).slice(0, 400).join(',')}" data-rotulo="${J.esc(nome)}"`;
    const porMes = (lista) => meses.map((m) => { const l = lista.filter((d) => d.data.slice(0, 7) === m); return { m, v: l.length && J.ehRec(l[0]) ? J.somaRec(l) : J.soma(l), itens: l }; });
    const barrasMes = (lista) => J.listaBarras(porMes(lista).slice(-12).map((x) => ({ nome: J.nomeMes(x.m), v: x.v, act: ver(x.itens, J.nomeMes(x.m)) })));
    const media = (v) => J.r2(v / Math.max(1, meses.length));

    if (tipo === 'despesas') {
      r.kpis = [['Total de despesas', tD], ['Média por mês', media(tD)], ['Ainda a pagar', J.soma(desp.filter((d) => !d.pago))], ['Lançamentos', String(desp.length)]]; r.grafico = meses.length > 1 ? barrasMes(desp) : J.donut(J.porCategoria(desp), 'despesas');
      r.cols = [['Data', 'd'], ['Descrição', 't'], ['Categoria', 't'], ['Conta', 't'], ['Valor', 'm'], ['Situação', 't']]; r.linhas = desp.map((d) => [d.data, d.desc + (d.parcela ? ` (${d.i}/${d.n})` : ''), nomeCat(d), d.pag || '', d.valor, sit(d)]); r.chaves = desp.map(J.chaveMov);
    } else if (tipo === 'receitas') {
      const tp = J.agrupar(rec.map((x) => Object.assign({}, x, { valor: x.recebido })), (x) => x.tipo);
      r.kpis = [['Recebido', tR], ['Média por mês', media(tR)], ['A receber', J.r2(J.soma(rec) - tR)], ['Lançamentos', String(rec.length)]]; r.grafico = meses.length > 1 ? barrasMes(rec) : J.listaBarras(tp.map((x) => ({ nome: x.nome, v: x.total, pct: x.pct })));
      r.cols = [['Data', 'd'], ['Descrição', 't'], ['Tipo', 't'], ['Conta', 't'], ['Previsto', 'm'], ['Recebido', 'm']]; r.linhas = rec.map((x) => [x.data, x.desc, x.tipo || '', x.pag || '', x.valor, x.recebido]); r.chaves = rec.map(J.chaveMov);
    } else if (tipo === 'fluxo') {
      /* caixa: compra em cartão cadastrado sai no pagamento da fatura; só o que já entrou e já foi pago */
      const mov = {}, add = (d, e, s) => { if (d < de || d > ate) return; const o = mov[d] = mov[d] || { e: 0, s: 0 }; o.e += J.cent(e); o.s += J.cent(s); };
      rec.forEach((x) => { if (x.recebido) add(x.data, x.recebido, 0); }); desp.forEach((d) => { if (d.pago && !J.cartaoDe(d.pag)) add(d.data, 0, d.valor); });
      if (!f.cat) J.dados.cartoes.forEach((c) => { if (f.conta && f.conta !== c.nome) return; J.mesesDe(J.addMeses(de.slice(0, 7), -1), J.addMeses(ate.slice(0, 7), 1)).forEach((m) => { const ft = J.fatura(c, m), pg = J.r2(ft.total - ft.aberto); if (pg) add(ft.pagamento ? ft.pagamento.em : ft.venc, 0, pg); }); });
      let ac = 0; const ds = Object.keys(mov).sort(); r.linhas = ds.map((d) => { ac += mov[d].e - mov[d].s; return [d, mov[d].e / 100, mov[d].s / 100, (mov[d].e - mov[d].s) / 100, ac / 100]; });
      const e = ds.reduce((a, d) => a + mov[d].e, 0) / 100, s = ds.reduce((a, d) => a + mov[d].s, 0) / 100; r.kpis = [['Entrou', e], ['Saiu', s], ['Resultado', J.r2(e - s)]]; r.cols = [['Data', 'd'], ['Entrou', 'm'], ['Saiu', 'm'], ['No dia', 'm'], ['Acumulado', 'm']];
      r.grafico = J.linhaSaldo(r.linhas.slice(-90).map((l, i, x) => ({ label: J.dia(l[0]), curto: i === 0 || i === x.length - 1 ? J.dia(l[0]) : '', v: l[4] })), true); r.nota = 'Só o que já entrou e já foi pago. Compras no cartão aparecem no pagamento da fatura.';
    } else if (tipo === 'categoria') {
      const cs = J.porCategoria(desp); r.kpis = [['Total', tD], ['Maior categoria', cs[0] ? cs[0].c.nome : '—'], ['Categorias usadas', String(cs.length)]]; r.grafico = J.donut(cs, 'despesas');
      r.cols = [['Categoria', 't'], ['Total', 'm'], ['% do total', 'p'], ['Média por mês', 'm'], ['Lançamentos', 'n']]; r.linhas = cs.map((c) => [c.c.nome, c.total, c.pct, media(c.total), desp.filter((d) => d.cat === c.c.id).length]); r.vers = cs.map((c) => ver(desp.filter((d) => d.cat === c.c.id), c.c.nome));
    } else if (tipo === 'identificacao' || tipo === 'forma') {
      const g = J.agrupar(desp, (d) => d[tipo === 'forma' ? 'forma' : 'ident']), rot = tipo === 'forma' ? 'Forma de pagamento' : 'Identificação', sem = g.find((x) => x.nome === 'Não informado');
      r.kpis = [['Total', tD], ['Maior', g.filter((x) => x !== sem)[0] ? g.filter((x) => x !== sem)[0].nome : '—'], ['Sem informação', sem ? sem.total : 0]]; r.grafico = J.listaBarras(g.slice(0, 10).map((x) => ({ nome: x.nome, v: x.total, pct: x.pct, act: ver(x.itens, x.nome) })));
      r.cols = [[rot, 't'], ['Total', 'm'], ['% do total', 'p'], ['Lançamentos', 'n'], ['Média', 'm']]; r.linhas = g.map((x) => [x.nome, x.total, x.pct, x.itens.length, J.r2(x.total / x.itens.length)]); r.vers = g.map((x) => ver(x.itens, x.nome));
      if (sem) r.nota = `Preencha "${rot}" nos lançamentos para detalhar o que aparece como "Não informado".`;
    } else if (tipo === 'cartao') {
      const cs = J.dados.cartoes.slice(); if (!cs.some((c) => c.nome === 'Cartão de crédito')) cs.push({ nome: 'Cartão de crédito' });
      cs.filter((c) => !f.conta || c.nome === f.conta).forEach((c) => meses.forEach((m) => { const ft = J.fatura(c, m); if (ft.total) r.linhas.push([c.nome, J.nomeMes(m), ft.venc, ft.total, ft.aberto, ft.itens.length]); }));
      const g = J.agrupar(r.linhas.map((l) => ({ nome: l[0], valor: l[3] })), (x) => x.nome); r.kpis = [['Total em faturas', J.r2(r.linhas.reduce((a, l) => a + l[3], 0))], ['Em aberto', J.r2(r.linhas.reduce((a, l) => a + l[4], 0))], ['Faturas', String(r.linhas.length)]];
      r.grafico = J.listaBarras(g.map((x) => ({ nome: x.nome, v: x.total, pct: x.pct }))); r.cols = [['Cartão', 't'], ['Fatura', 't'], ['Vence', 'd'], ['Total', 'm'], ['Em aberto', 'm'], ['Lançamentos', 'n']]; r.nota = 'Pelo mês da fatura, não pela data da compra.';
    } else if (tipo === 'parcelamentos') {
      const l = J.dados.parcelas.filter((p) => passa(p) && meses.some((m) => J.indiceParcela(p, m))), no = (p) => J.r2(meses.reduce((a, m) => { const i = J.indiceParcela(p, m); return a + (i ? J.valorParcela(p, i) : 0); }, 0)), h = J.MES_ATUAL;
      r.cols = [['Compra', 't'], ['Cartão ou conta', 't'], ['Total', 'm'], ['Parcelas', 'n'], ['No período', 'm'], ['Depois deste mês', 'm'], ['Termina', 't']]; r.linhas = l.map((p) => [p.desc, p.pag || '', p.total, p.n, no(p), J.parcelasApos(p, h), J.nomeMes(p.canceladaEm ? J.addMeses(p.canceladaEm, -1) : J.addMeses(p.inicio, p.n - 1))]);
      r.kpis = [['Parcelas no período', J.r2(l.reduce((a, p) => a + no(p), 0))], ['Falta depois deste mês', J.r2(l.reduce((a, p) => a + J.parcelasApos(p, h), 0))], ['Compras', String(l.length)]]; r.grafico = J.colunasCompromisso(J.compromissos(h, 7)); r.chaves = l.map((p) => `p${p.id}:${meses.find((m) => J.indiceParcela(p, m))}`);
    } else if (tipo === 'recorrentes') {
      const l = J.dados.fixas.filter((x) => passa(x) && meses.some((m) => J.fixaAtiva(x, m))), k = (x) => (x.kind === 'rec' ? J.somaRec : J.soma)(todos.filter((t) => t.fid === x.id));
      r.cols = [['Descrição', 't'], ['Tipo', 't'], ['Valor', 'm'], ['Dia', 'n'], ['Frequência', 't'], ['No período', 'm']]; r.linhas = l.map((x) => [x.desc, x.kind === 'rec' ? 'Receita' : J.CAT[x.cat].nome, x.valor, x.dia, J.nomeCada(x.cada || 1), k(x)]);
      const s = (q) => J.r2(l.filter((x) => x.kind === q).reduce((a, x) => a + k(x), 0)); r.kpis = [['Despesas recorrentes no período', s('desp')], ['Receitas recorrentes no período', s('rec')], ['Cadastrados', String(l.length)]]; r.grafico = J.listaBarras(l.filter((x) => x.kind === 'desp').map((x) => ({ nome: x.desc, v: k(x) })).sort((a, b) => b.v - a.v).slice(0, 10)); r.chaves = l.map((x) => `f${x.id}:${meses.find((m) => J.fixaAtiva(x, m))}`);
    } else if (tipo === 'mensal' || tipo === 'anual') {
      const per = tipo === 'mensal' ? meses.map((m) => [J.nomeMes(m), [m]]) : [...new Set(meses.map((m) => m.slice(0, 4)))].map((a) => [a, meses.filter((m) => m.slice(0, 4) === a)]);
      const l = per.map((p) => { const t = todos.filter((x) => p[1].indexOf(x.data.slice(0, 7)) >= 0), e = J.somaRec(t.filter(J.ehRec)), d = J.soma(t.filter((x) => !J.ehRec(x))); return { rot: p[0], m: p[1][0], totRec: e, totDesp: d, saldo: J.r2(e - d) }; });
      r.cols = [[tipo === 'mensal' ? 'Mês' : 'Ano', 't'], ['Receitas', 'm'], ['Despesas', 'm'], ['Resultado', 'm'], ['Sobra', 'p']]; r.linhas = l.map((x) => [x.rot, x.totRec, x.totDesp, x.saldo, x.totRec ? x.saldo / x.totRec * 100 : null]);
      r.kpis = [['Receitas', tR], ['Despesas', tD], ['Resultado', J.r2(tR - tD)], ['Melhor período', l.length ? l.slice().sort((a, b) => b.saldo - a.saldo)[0].rot : '—']];
      r.grafico = tipo === 'mensal' ? J.barrasComparativo(l.slice(-12)) : J.listaBarras([].concat(...l.map((x) => [{ nome: `${x.rot} · receitas`, v: x.totRec, cor: 'var(--pos)' }, { nome: `${x.rot} · despesas`, v: x.totDesp, cor: 'var(--neg)' }]))); if (tipo === 'anual') r.nota = 'Soma só os meses dentro do período escolhido.';
    } else {
      const l = J.dados.metas; r.cols = [['Meta', 't'], ['Alvo', 'm'], ['Guardado', 'm'], ['Falta', 'm'], ['Progresso', 'p'], ['Prazo', 't'], ['No período', 'm']];
      r.linhas = l.map((g) => { const p = J.planoMeta(g); return [g.nome, g.alvo, g.guardado, p.falta, p.fr * 100, g.prazo ? J.nomeMes(g.prazo) : 'Sem prazo', J.soma((g.aportes || []).filter((a) => a.data >= de && a.data <= ate))]; });
      r.kpis = [['Guardado em metas', J.r2(l.reduce((a, g) => a + g.guardado, 0))], ['Falta no total', J.r2(l.reduce((a, g) => a + J.planoMeta(g).falta, 0))], ['Contribuições no período', J.r2(r.linhas.reduce((a, x) => a + x[6], 0))]]; r.grafico = l.map((g) => { const p = J.planoMeta(g); return `<div class="bar-row"><div class="mini-row"><span>${J.esc(g.nome)}</span><b class="num">${J.pct(p.fr * 100)}</b></div>${J.progresso(p.fr, 'var(--gold)')}</div>`; }).join('');
    }
    return r;
  };
})(window.J);
