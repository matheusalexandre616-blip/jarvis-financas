/* Jarvis Finance · Início: painel montado com blocos que você liga, desliga e reordena */
'use strict';
(function (J) {
  const u = J.ui;
  /* id, nome, largura (de 12), ligado de início */
  J.WIDGETS = [
    ['saldo', 'Saldo disponível', 8, 1], ['ia', 'Leitura do Jarvis', 4, 1], ['resumo', 'Indicadores do período', 12, 1], ['alertas', 'Alertas', 12, 1],
    ['saude', 'Saúde financeira', 4, 1], ['fluxo', 'Fluxo de caixa mensal', 8, 1], ['categorias', 'Despesas por categoria', 6, 1], ['vencimentos', 'Próximos vencimentos', 6, 1],
    ['movimentos', 'Últimas movimentações', 7, 1], ['parcelas', 'Parcelas futuras', 5, 1], ['evolucao', 'Evolução do saldo', 7, 1], ['metas', 'Metas', 5, 1],
    ['comparativo', 'Comparar meses', 6, 1], ['orcamento', 'Orçamento', 6, 1], ['calor', 'Gastos por dia', 6, 1], ['faturas', 'Faturas dos cartões', 6, 1], ['futuro', 'Próximos 90 dias', 12, 0]
  ];
  J.cfgWidgets = () => {
    const c = J.dados.config, l = Array.isArray(c.widgets) ? c.widgets.filter((x) => x && J.WIDGETS.some((w) => w[0] === x.id)).map((x) => ({ id: x.id, on: x.on !== false })) : [];
    J.WIDGETS.forEach((w) => { if (!l.some((x) => x.id === w[0])) l.push({ id: w[0], on: !!w[3] }); });
    return l;
  };
  const link = (rot, tab) => `<button type="button" class="link" data-act="tab" data-tab="${tab}">${rot}</button>`;
  const versus = (p) => (p.n === 1 ? 'vs mês anterior' : 'vs período anterior');

  /* Aviso de cálculo rápido: cada bloco recebe o mês, o mês calculado e o período escolhido */
  const W = {
    saldo: (m, k, p) => {
      const D = J.dados, tem = D.contas.length > 0, disp = tem ? J.saldoTotal(m) : k.saldo;
      return `<section class="card hero"><div class="hero-top"><span class="lbl">${tem ? (m === J.MES_ATUAL ? 'Saldo disponível nas contas' : `Saldo nas contas no fim de ${J.mesNome(m).toLowerCase()}`) : 'Resultado do mês'}</span>${J.icBtn(D.config.ocultar ? 'eyeOff' : 'eye', D.config.ocultar ? 'Mostrar valores' : 'Ocultar valores', 'ocultar')}</div>
        <div class="hero-v num">${J.fmt(disp)}</div><div class="hero-d">${p.comparavel ? `<span class="delta ${p.saldo >= p.ant.saldo ? 'bom' : 'ruim'}">Resultado ${J.fmt(Math.abs(J.r2(p.saldo - p.ant.saldo)))} ${p.saldo >= p.ant.saldo ? 'melhor' : 'pior'} que ${p.n === 1 ? 'no mês anterior' : 'no período anterior'}</span>` : J.delta(null)}${tem ? '' : ` ${link('Cadastre suas contas para ver o saldo de verdade', 'contas')}`}</div>
        <div class="hero-grid">
          <button type="button" data-act="ver" data-tipo="receita" data-per="${p.per}"><span class="lbl">${J.svg('down', 14)} Receitas</span><b class="num v-in">${J.fmt(p.totRec)}</b>${p.aReceber ? `<small>+ ${J.fmt(p.aReceber)} a receber</small>` : '<small>tudo recebido</small>'}</button>
          <button type="button" data-act="ver" data-tipo="despesa" data-per="${p.per}"><span class="lbl">${J.svg('up', 14)} Despesas</span><b class="num v-out">${J.fmt(p.totDesp)}</b><small>${p.totPend ? `${J.fmt(p.totPend)} pendente` : 'tudo pago'}</small></button>
          <button type="button" data-act="tab" data-tab="futuro"><span class="lbl">${J.svg('trend', 14)} Saldo projetado ${J.est()}</span><b class="num ${k.projetado >= 0 ? 'v-in' : 'v-out'}">${J.fmt(k.projetado)}</b><small>${J.mesNome(m).toLowerCase()}: tudo que está previsto entrar menos as despesas</small></button>
        </div></section>`;
    },
    ia: (m) => {
      const ins = J.insights(m).slice(0, 3);
      return `<section class="card ai"><header class="card-h"><h2><span class="ai-dot"></span>Jarvis</h2>${link('Abrir assistente', 'jarvis')}</header>
        ${ins.length ? `<ul class="ins">${ins.map((i) => `<li><span class="ins-ic">${J.svg(i.ic, 16)}</span><div><b>${J.esc(i.t)}</b><p>${J.esc(i.d)}</p></div></li>`).join('')}</ul>` : J.vazioBox('Lance movimentações para eu analisar.')}
        <form class="ask" data-form="ask" autocomplete="off"><input name="q" placeholder="Pergunte ou conte um gasto" aria-label="Pergunta para o Jarvis"><button type="submit" aria-label="Enviar">${J.svg('send', 18, 2.2)}</button></form></section>`;
    },
    resumo: (m, k, p) => {
      const c = p.comparavel, v = versus(p), sobra = p.totRec ? p.saldo / p.totRec * 100 : null;
      return `<div class="grid g4">${J.kpi('Receitas', J.fmt(p.totRec), J.delta(c ? J.variacao(p.totRec, p.ant.totRec) : null, false, v), 'down', 'pos', `data-act="ver" data-tipo="receita" data-per="${p.per}"`)}
        ${J.kpi('Despesas', J.fmt(p.totDesp), J.delta(c ? J.variacao(p.totDesp, p.ant.totDesp) : null, true, v), 'up', 'neg', `data-act="ver" data-tipo="despesa" data-per="${p.per}"`)}
        ${J.kpi('Resultado', J.fmt(p.saldo), sobra != null ? `${sobra >= 0 ? 'sobram' : 'faltam'} ${J.pct(Math.abs(sobra))} do recebido` : 'sem receitas no período', 'trend', p.saldo >= 0 ? 'pos' : 'neg', 'data-act="tab" data-tab="relatorios"')}
        ${J.kpi('A pagar no mês', J.fmt(k.totPend), J.plural(k.pend.length, 'conta pendente', 'contas pendentes'), 'clock', 'gold', 'data-act="ver" data-tipo="despesa" data-status="pendente"')}</div>`;
    },
    alertas: (m) => {
      const l = J.alertas(m).filter((a) => a.tipo !== 'ok'), v = u.alertasTudo ? l : l.slice(0, 3); if (!l.length) return '';
      return J.secao('Pedem sua atenção', `<div class="alertas">${v.map((a) => `<button type="button" class="notif-i ${a.tipo}" data-act="tab" data-tab="${a.ir}"><span class="ni-ic">${J.svg(a.ic, 16)}</span><span><b>${J.esc(a.t)}</b><small>${J.esc(a.d)}</small></span></button>`).join('')}</div>`, l.length > 3 ? `<button type="button" class="link" data-act="alertastudo">${u.alertasTudo ? 'Ver menos' : `Ver os ${l.length}`}</button>` : '');
    },
    saude: (m) => {
      const s = J.saude(m); if (!s.ok) return J.secao('Saúde financeira', J.vazioBox('Lance sua renda e suas contas para eu calcular a nota.', J.btn('Ver os critérios', 'tab', { cls: 'sm ghost', attrs: 'data-tab="saude"' }), 'heart'));
      const pior = s.pesam[0], bom = s.ajudam[0];
      return J.secao('Saúde financeira', `<button type="button" class="saude-w" data-act="tab" data-tab="saude" aria-label="Ver detalhes da saúde financeira">${J.anel(s.nota, s.tom, s.faixa)}</button><div class="mini">${bom ? `<div class="mini-row sm"><span>${J.svg('check', 14)} ${bom.nome}</span><span class="v-in">ajuda</span></div>` : ''}${pior ? `<div class="mini-row sm"><span>${J.svg('alert', 14)} ${pior.nome}</span><span class="gold">pesa</span></div>` : ''}</div>`, link('Entender', 'saude'));
    },
    fluxo: (m) => J.secao('Fluxo de caixa mensal', J.barrasComparativo(J.historico(m, u.meses)) + '<h3 class="sub">Resultado de cada mês</h3>' + J.barrasFluxo(J.historico(m, u.meses)), J.seg('Quantidade de meses', [[3, '3m'], [6, '6m'], [12, '12m']], u.meses, 'nmeses', 'mini-seg')),
    categorias: (m, k, p) => J.secao('Despesas por categoria', J.donut(J.porCategoria(p.desp), p.n === 1 ? 'no mês' : 'no período'), p.desp.length ? '<span class="muted sm">Toque para ver os lançamentos</span>' : ''),
    vencimentos: () => { const pr = J.proximasContas(30), vc = J.contasVencidas(); return J.secao('Próximos vencimentos', (vc.length ? `<h3 class="sub late">Vencidas</h3>${J.listaContas(vc.slice(0, 4), '')}<h3 class="sub">A vencer</h3>` : '') + J.listaContas(pr.slice(0, 5), 'Nada vence nos próximos 30 dias.'), link('Calendário', 'calendario')); },
    movimentos: (m, k, p) => { const l = J.movimentos(p.ini + '-01', J.dataNoMes(p.fim, 31)).filter((t) => t.data <= J.HOJE || m > J.MES_ATUAL).sort(J.porData).slice(0, 6); return J.secao('Últimas movimentações', J.linhasMov(l, { semDias: true, vazio: 'Sem movimentações neste período.' }), link('Ver extrato', 'lancamentos')); },
    parcelas: (m) => { const cs = J.compromissos(J.addMeses(m, 1), 6), t = J.comprometimentoFuturo(m); return J.secao('Parcelas futuras', cs.some((c) => c.total) ? `<div class="mini-row"><b class="num goal-v">${J.fmt(t)}</b><span class="muted sm">a vencer em parcelas</span></div>${J.colunasCompromisso(cs)}` : J.vazioBox('Nenhuma parcela nos próximos meses.', '', 'layers'), link('Detalhes', 'parcelamentos')); },
    evolucao: (m) => {
      const tem = J.dados.contas.length > 0, d = J.saldoDiario(m), dia = u.evol !== 'meses' && d.length > 1; let ac = 0;
      const meses = J.historico(m, Math.max(6, u.meses)).map((h) => { ac = J.r2(ac + h.saldo); return { label: J.nomeMes(h.m), curto: J.curtoMes(h.m), v: tem ? J.saldoTotal(h.m) : ac }; });
      return J.secao('Evolução do saldo', (dia ? J.linhaSaldo(d.map((p, i) => ({ label: J.dia(p.data), curto: i === 0 || i === d.length - 1 || (p.dia % 7 === 1 && d.length - p.dia > 3) ? J.dia(p.data) : '', v: p.v })), true) : J.linhaSaldo(meses)) + `<p class="muted sm">${tem ? 'Saldo das contas cadastradas.' : 'Recebido menos despesas, começando do zero.'} Só fatos, sem previsão.</p>`, d.length > 1 ? J.seg('Período do gráfico', [['dias', 'No mês'], ['meses', 'Meses']], dia ? 'dias' : 'meses', 'evol', 'mini-seg') : '');
    },
    metas: () => { const l = J.dados.metas; return J.secao('Metas', l.length ? `<div class="mini">${l.slice(0, 4).map((g) => { const p = J.planoMeta(g); return `<button type="button" class="meta-w" data-act="metadet" data-id="${g.id}"><span class="mini-row"><span>${p.atingida ? J.selo(18) : ''}${J.esc(g.nome)}</span><b class="num">${J.pct(p.fr * 100)}</b></span>${J.progresso(p.fr, p.atingida ? 'var(--pos)' : 'var(--gold)')}<small class="muted">${p.atingida ? 'Meta batida' : `${J.fmt(g.guardado)} de ${J.fmt(g.alvo)}${p.porMes ? ` · guardar ${J.fmt(p.porMes)} por mês` : ''}`}</small></button>`; }).join('')}</div>` : J.vazioBox('Nenhuma meta criada.', J.btn('Criar meta', 'novameta', { cls: 'sm ghost', ic: 'plus' }), 'target'), l.length ? link('Ver todas', 'metas') : ''); },
    comparativo: (m) => {
      const ref = u.cmpMes && u.cmpMes !== m ? u.cmpMes : J.addMeses(m, -1), c = J.comparativo(m, ref), fx = J.faixaDados(), ops = J.mesesDe(fx.ini < J.addMeses(m, -12) ? fx.ini : J.addMeses(m, -12), fx.fim).filter((x) => x !== m).reverse().slice(0, 36).map((x) => [x, J.nomeMes(x)]);
      return J.secao(`${J.mesNome(m)} x`, c.ok ? `<ul class="cmp">${c.linhas.map((l) => `<li><span>${l.rot}</span><span class="num muted">${J.fmt(l.antes)}</span><b class="num">${J.fmt(l.atual)}</b>${l.dif ? `<span class="delta ${(l.inverso ? l.dif < 0 : l.dif > 0) ? 'bom' : 'ruim'}">${l.dif > 0 ? '+' : '−'}${J.fmt(Math.abs(l.dif))}</span>` : '<span class="delta">igual</span>'}</li>`).join('')}</ul>${c.cats.filter((x) => x.dif).slice(0, 3).map((x) => `<button type="button" class="mini-row sm lin" data-act="cat" data-cat="${x.c.id}"><span><i class="dot" style="background:${x.c.cor}"></i>${x.c.nome}</span><span class="num ${x.dif > 0 ? 'v-out' : 'v-in'}">${x.dif > 0 ? '+' : '−'}${J.fmt(Math.abs(x.dif))}</span></button>`).join('')}${c.andamento ? '<p class="muted sm">O mês ainda está em andamento.</p>' : ''}` : J.vazioBox(c.motivo === 'mes-vazio' ? 'Este mês ainda não tem lançamentos.' : `${J.nomeMes(ref)} não tem receitas lançadas, então a comparação não seria justa.`, '', 'swap'), `<label class="sel-m"><span class="sr">Mês para comparar</span><select data-muda="cmpmes">${J.opts(ops, ref)}</select></label>`);
    },
    orcamento: (m, k) => {
      const t = J.orcTotal(), us = J.usoOrcamento(m); if (!t) return J.secao('Orçamento', J.vazioBox('Defina quanto quer gastar por categoria.', J.btn('Definir limites', 'tab', { cls: 'sm ghost', attrs: 'data-tab="planejamento"' }), 'wallet'));
      return J.secao('Orçamento', `<div class="mini"><div class="mini-row"><span>Despesas do mês</span><b class="num">${J.fmt(k.totDesp)} / ${J.fmt(t)}</b></div>${J.barraUso(k.totDesp / t)}${us.slice(0, 4).map((r) => `<button type="button" class="meta-w" data-act="cat" data-cat="${r.c.id}"><span class="mini-row sm"><span><i class="dot" style="background:${r.c.cor}"></i>${r.c.nome}</span><span class="num ${r.uso > 1 ? 'v-out' : r.uso >= 0.8 ? 'gold' : ''}">${r.uso > 1 ? 'passou · ' : ''}${Math.round(r.uso * 100)}%</span></span>${J.barraUso(r.uso)}</button>`).join('')}</div>`, link('Ajustar', 'planejamento'));
    },
    calor: (m) => {
      const g = J.gastosPorDia(m, u.calTudo), d = u.calDia ? g.dias[u.calDia - 1] : null;
      return J.secao('Gastos por dia', J.calor(g, u.calDia) + (d ? `<div class="cal-dia"><div class="mini-row"><b>${J.dia(d.data)}</b><b class="num">${J.fmt(d.total)}</b></div>${d.itens.length ? J.linhasMov(d.itens, { semDias: true }) : '<p class="muted sm">Sem gastos neste dia.</p>'}</div>` : '<p class="muted sm">Toque em um dia para ver os gastos.</p>'), J.seg('Gastos no mapa', [['0', 'Dia a dia'], ['1', 'Tudo']], u.calTudo ? '1' : '0', 'caltudo', 'mini-seg'));
    },
    faturas: (m) => J.secao('Faturas dos cartões', J.dados.cartoes.length ? `<div class="mini">${J.dados.cartoes.map((c) => { const f = J.fatura(c, m), l = J.limiteOcupado(c); return `<button type="button" class="meta-w" data-act="fatura" data-id="${c.id}" data-m="${m}"><span class="mini-row"><span>${J.svg('card', 16)} ${J.esc(c.nome)}</span><b class="num">${J.fmt(f.total)}</b></span>${c.limite ? J.barraUso(l.total / c.limite) : ''}<small class="muted">vence ${J.dia(f.venc)} · ${{ vazia: 'sem lançamentos', paga: 'paga', vencida: 'vencida', fechada: 'fechada', aberta: 'aberta', futura: 'futura' }[f.status]}${c.limite ? ` · ${J.fmt(l.livre)} de limite livre` : ''}</small></button>`; }).join('')}</div>` : J.vazioBox('Nenhum cartão cadastrado.', J.btn('Cadastrar cartão', 'tab', { cls: 'sm ghost', attrs: 'data-tab="cartoes"' }), 'card'), J.dados.cartoes.length ? link('Ver cartões', 'cartoes') : ''),
    futuro: () => { const f = J.futuro(90); return J.secao(`Próximos 90 dias ${J.est()}`, J.linhasCenarios(f.cenarios.slice(0, 2)) + `<div class="cen-l">${f.cenarios.slice(0, 2).map((c) => `<span>${J.tracoCen(c.id)} ${c.nome} <b class="num">${J.fmt(c.final)}</b></span>`).join('')}</div>`, link('Abrir', 'futuro')); }
  };

  J.views.visao = () => {
    if (!J.temDados()) return `<section class="card welcome"><span class="w-ic">${J.svg('spark', 28)}</span><h2>Vamos começar</h2><p>Lance o que entra e o que sai. Todos os números do painel saem dos seus lançamentos: nada é inventado.</p>
        <div class="w-steps">${J.btn('Lançar receita', 'novo', { ic: 'down', attrs: 'data-tipo="receita"' })}${J.btn('Lançar despesa', 'novo', { cls: 'ghost', ic: 'up', attrs: 'data-tipo="despesa"' })}${J.btn('Cadastrar conta', 'novaconta', { cls: 'ghost', ic: 'bank' })}${J.btn('Entrar ou importar backup', 'tab', { cls: 'ghost', ic: 'upload', attrs: 'data-tab="config"' })}</div></section>`;
    const m = u.mes, k = J.doMes(m), p = J.periodo(m, u.per);
    const blocos = J.cfgWidgets().filter((x) => x.on).map((x) => { let h; try { h = W[x.id](m, k, p); } catch (e) { J.erro(e, 'bloco ' + x.id); h = J.aviso('aviso', 'Este bloco não carregou', 'Os outros números continuam certos.'); } return h ? `<div class="w-b w${J.WIDGETS.find((w) => w[0] === x.id)[2]}">${h}</div>` : ''; }).join('');
    return `<div class="per-l">${J.seg('Período do painel', J.PERIODOS, u.per, 'per', 'rola')}${p.n > 1 ? `<span class="muted sm">${p.rot}</span>` : ''}</div><div class="painel">${blocos}</div>`;
  };
  Object.assign(J.acoes, {
    per: (b) => { u.per = b.getAttribute('data-v'); u.animar = true; }, nmeses: (b) => { u.meses = +b.getAttribute('data-v'); }, evol: (b) => { u.evol = b.getAttribute('data-v'); },
    caltudo: (b) => { u.calTudo = b.getAttribute('data-v') === '1'; }, caldia: (b) => { const d = +b.getAttribute('data-d'); u.calDia = u.calDia === d ? 0 : d; }, alertastudo: () => { u.alertasTudo = !u.alertasTudo; },
    widgets: () => { u.modal = { nome: 'widgets' }; },
    wmove: (b) => { const l = J.cfgWidgets(), i = l.findIndex((x) => x.id === b.getAttribute('data-w')), j = i + +b.getAttribute('data-d'); if (j < 0 || j >= l.length) return false; [l[i], l[j]] = [l[j], l[i]]; J.dados.config.widgets = l; J.salvar(); },
    wpadrao: () => { J.dados.config.widgets = null; J.salvar(); }
  });
  J.escolheu.cmpmes = (el) => { u.cmpMes = el.value; J.render(); };
  J.escolheu.widget = (el) => { const l = J.cfgWidgets(); l.find((x) => x.id === el.name).on = el.checked; J.dados.config.widgets = l; J.salvar(); J.render(); };
  J.modais.widgets = () => { const l = J.cfgWidgets(); return J.janela('Personalizar o Início', `<p class="muted sm">Ligue, desligue e mude a ordem dos blocos.</p><ul class="wlist">${l.map((x, i) => { const n = J.WIDGETS.find((w) => w[0] === x.id)[1]; return `<li>${J.tgl(x.id, n, x.on, 'data-muda="widget"')}<span class="acts"><button type="button" class="icon-btn sm" data-act="wmove" data-w="${x.id}" data-d="-1" ${i ? '' : 'disabled'} aria-label="Subir ${n}">${J.svg('up', 16)}</button><button type="button" class="icon-btn sm" data-act="wmove" data-w="${x.id}" data-d="1" ${i < l.length - 1 ? '' : 'disabled'} aria-label="Descer ${n}">${J.svg('down', 16)}</button></span></li>`; }).join('')}</ul><div class="m-act">${J.btn('Voltar ao padrão', 'wpadrao', { cls: 'ghost' })}${J.btn('Pronto', 'fechar')}</div>`); };

  /* ---- busca em tudo ---- */
  J.acoes.busca = () => { u.sheet = false; u.busca = ''; u.modal = { nome: 'busca' }; };
  const achados = () => { const l = J.buscar(u.busca); if (J.semAcento(u.busca).trim().length < 2) return '<p class="muted pad-s">Procure por loja, pessoa, categoria, valor, conta, meta ou tela.</p>'; if (!l.length) return J.vazioBox('Nada encontrado.', '', 'search'); let g = ''; return l.map((x) => `${x.g !== g ? `<h3 class="sub">${g = x.g}</h3>` : ''}<button type="button" class="ach" ${x.chave ? `data-act="detalhe" data-ch="${x.chave}"` : `data-act="tab" data-tab="${x.tab}"`}>${J.svg(x.ic, 18)}<span><b>${J.esc(x.t)}</b><small>${J.esc(x.d)}</small></span></button>`).join('') + (l.total > 12 ? `<button type="button" class="link" data-act="buscatudo">Ver os ${l.total} lançamentos no extrato</button>` : ''); };
  J.modais.busca = () => J.janela('Buscar', `<label class="search">${J.svg('search', 18)}<input data-input="busca" type="search" value="${J.esc(u.busca)}" placeholder="O que você procura?" aria-label="Buscar em tudo" autocomplete="off"></label><div id="achados" aria-live="polite">${achados()}</div>`, 'busca-m');
  J.digitou.busca = (el) => { u.busca = el.value; document.getElementById('achados').innerHTML = achados(); };
  J.acoes.buscatudo = () => { J.abrirExtrato({ q: u.busca, per: 'tudo' }); return false; };
})(window.J);
