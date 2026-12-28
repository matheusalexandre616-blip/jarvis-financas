/* Jarvis Finanças · Visão geral (dashboard) */
'use strict';
(function (J) {
  J.linhaMov = (t, compacto) => {
    const rec = t.origem === 'receita' || t.kind === 'rec';
    const cat = rec ? t.tipo : (J.CAT[t.cat] || J.CAT.outros).nome, cor = rec ? 'var(--pos)' : (J.CAT[t.cat] || J.CAT.outros).cor;
    const tipo = rec ? (t.fixa ? 'Receita fixa' : 'Receita') : t.origem === 'fixa' ? 'Despesa fixa' : t.origem === 'parcela' ? `Parcela ${t.i}/${t.n}` : 'Despesa';
    const valor = rec ? `<span class="num v-in">+ ${J.fmt(t.recebido)}</span>` : `<span class="num v-out">− ${J.fmt(t.valor)}</span>`;
    const status = rec ? J.statusRec(t) : J.statusDesp(t);
    return `<tr><td><div class="mov"><span class="mov-ic" style="--c:${cor}">${J.svg(rec ? 'down' : t.origem === 'parcela' ? 'layers' : t.origem === 'fixa' ? 'calendar' : 'up', 16)}</span><span class="mov-t"><b>${J.esc(t.desc)}</b>${compacto ? `<small>${J.esc(cat)} · ${J.dia(t.data)}</small>` : ''}</span></div></td>
      ${compacto ? '' : `<td>${J.esc(cat)}</td><td>${J.dia(t.data)}</td><td>${tipo}</td><td>${J.esc(t.pag || '')}</td>`}<td class="r">${valor}</td><td class="r">${status}</td></tr>`;
  };

  J.views = J.views || {};
  J.views.visao = () => {
    const m = J.ui.mes, k = J.doMes(m), antR = J.doMes(J.addMeses(m, -1)), D = J.dados;
    /* só compara com o mês anterior se ele tiver receitas lançadas, para não exibir variações sem sentido */
    const ant = antR.rec.length ? antR : { totRec: null, totDesp: null, saldo: null };
    const hist = J.historico(m, 6), temContas = D.contas.length > 0;
    const saldoDisp = temContas ? J.saldoTotal(m) : k.saldo;
    const dSaldo = J.variacao(k.saldo, ant.saldo);
    if (!k.temDados && !D.receitas.length && !D.fixas.length && !D.despesas.length && !D.parcelas.length) {
      return `<section class="card welcome"><span class="w-ic">${J.svg('spark', 28)}</span><h2>Bem-vindo ao Jarvis</h2><p>Comece lançando o que entra e o que sai. Todos os números do painel são calculados a partir dos seus lançamentos.</p>
        <div class="w-steps"><button class="btn" data-act="novo" data-tipo="receita">${J.svg('down', 18)} Lançar uma receita</button><button class="btn ghost" data-act="novo" data-tipo="despesa">${J.svg('up', 18)} Lançar uma despesa</button><button class="btn ghost" data-act="tab" data-tab="contas">${J.svg('bank', 18)} Cadastrar contas</button><button class="btn ghost" data-act="tab" data-tab="config">${J.svg('upload', 18)} Importar backup</button></div></section>`;
    }

    /* hero */
    const hero = `<section class="card hero">
      <div class="hero-top"><span class="lbl">${temContas ? 'Saldo disponível nas contas' : 'Saldo do mês'}</span><button class="icon-btn sm ghosted" data-act="ocultar" aria-label="${D.config.ocultar ? 'Mostrar valores' : 'Ocultar valores'}">${J.svg(D.config.ocultar ? 'eyeOff' : 'eye', 18)}</button></div>
      <div class="hero-v num">${J.fmt(saldoDisp)}</div>
      <div class="hero-d">${J.delta(dSaldo)}${temContas ? '' : ' <button class="link" data-act="tab" data-tab="contas">Cadastre suas contas para ver o saldo total</button>'}</div>
      <div class="hero-grid">
        <div><span class="lbl">${J.svg('down', 14)} Receitas do mês</span><b class="num v-in">${J.fmt(k.totRec)}</b>${k.aReceber ? `<small>+ ${J.fmt(k.aReceber)} a receber</small>` : ''}</div>
        <div><span class="lbl">${J.svg('up', 14)} Despesas do mês</span><b class="num v-out">${J.fmt(k.totDesp)}</b>${k.totPend ? `<small>${J.fmt(k.totPend)} pendente</small>` : ''}</div>
        <div><span class="lbl">${J.svg('trend', 14)} Saldo projetado <em class="est">estimativa</em></span><b class="num ${k.projetado >= 0 ? 'v-in' : 'v-out'}">${J.fmt(k.projetado)}</b><small>previsto − todas as despesas</small></div>
      </div></section>`;

    /* painel Jarvis */
    const ins = J.insights(m).slice(0, 4);
    const ia = `<section class="card ai"><header class="card-h"><h2><span class="ai-dot"></span>Jarvis IA</h2><button class="link" data-act="tab" data-tab="jarvis">Abrir assistente</button></header>
      ${ins.length ? `<ul class="ins">${ins.map((i) => `<li><span class="ins-ic">${J.svg(i.ic, 16)}</span><div><b>${J.esc(i.t)}</b><p>${J.esc(i.d)}</p></div></li>`).join('')}</ul>` : J.vazioBox('Lance movimentações para o Jarvis analisar.')}
      <form class="ask" data-form="ask"><input name="q" placeholder="Pergunte sobre suas finanças…" aria-label="Pergunta para o Jarvis" autocomplete="off"><button aria-label="Perguntar">${J.svg('send', 18, 2.2)}</button></form></section>`;

    /* indicadores */
    const futuro = J.comprometimentoFuturo(m);
    const kpis = `<div class="grid g4">
      ${J.kpi('Total de receitas', J.fmt(k.totRec), J.delta(J.variacao(k.totRec, ant.totRec)), 'down', 'pos')}
      ${J.kpi('Total de despesas', J.fmt(k.totDesp), J.delta(J.variacao(k.totDesp, ant.totDesp), true), 'up', 'neg')}
      ${J.kpi('Contas pendentes', `${k.pend.length}`, `${J.fmt(k.totPend)} a pagar neste mês`, 'clock', 'gold')}
      ${J.kpi('Parcelas futuras', J.fmt(futuro), `${D.parcelas.filter((p) => J.mesesEntre(p.inicio, m) + 1 < p.n).length} compras ainda em aberto`, 'layers', '')}
    </div>`;

    /* gráficos */
    let acum = 0;
    const pontos = hist.map((h) => { acum += h.saldo; return { label: J.nomeMes(h.m), curto: J.curtoMes(h.m), v: temContas ? J.saldoTotal(h.m) : J.r2(acum) }; });
    const graficos = `<div class="grid g2">
      ${J.secao('Fluxo de caixa · 6 meses', J.barrasComparativo(hist) + '<h3 class="sub">Saldo de cada mês</h3>' + J.barrasFluxo(hist), '<span class="muted sm">Passe o mouse ou toque nas barras</span>')}
      ${J.secao('Despesas por categoria', J.donut(J.porCategoria(k.desp), 'despesas'))}
    </div>`;

    /* planejamento */
    const prox = J.proximasContas().slice(0, 5), venc = J.contasVencidas().slice(0, 5);
    const listaContas = (l, vazio) => (l.length ? `<ul class="bills">${l.map((d) => { const n = J.diasAte(d.data); return `<li>${J.btnPago(d)}<div><b>${J.esc(d.desc)}</b><small>${J.dia(d.data)} · ${J.esc(d.pag)}</small></div><span class="when ${n < 0 ? 'late' : n <= 3 ? 'soon' : ''}">${n < 0 ? `${-n}d atrasada` : n === 0 ? 'hoje' : `em ${n}d`}</span><b class="num">${J.fmt(d.valor)}</b></li>`; }).join('')}</ul>` : `<p class="muted pad-s">${vazio}</p>`);
    const diario = J.saldoDiario(m), porDia = J.ui.evol !== 'meses' && diario.length > 1;
    const segE = `<div class="seg mini-seg" role="group" aria-label="Período do gráfico">${[['dias', 'No mês'], ['meses', '6 meses']].map((o) => `<button class="${(o[0] === 'dias') === porDia ? 'on' : ''}" data-act="evol" data-v="${o[0]}" aria-pressed="${(o[0] === 'dias') === porDia}">${o[1]}</button>`).join('')}</div>`;
    const evolucao = J.secao('Evolução do saldo', porDia
      ? J.linhaSaldo(diario.map((p, i) => ({ label: J.dia(p.data), curto: i === 0 || i === diario.length - 1 || (p.dia % 7 === 1 && diario.length - p.dia > 3) ? J.dia(p.data) : '', v: p.v })), true) + `<p class="muted sm">${temContas ? 'Saldo das contas cadastradas, dia a dia.' : 'Recebido menos despesas pagas, dia a dia, começando do zero no mês.'} Só o que já entrou e já foi pago.</p>`
      : J.linhaSaldo(pontos) + `<p class="muted sm">${temContas ? 'Saldo das contas cadastradas no fim de cada mês.' : 'Soma das sobras mês a mês nos últimos 6 meses.'}</p>`, diario.length > 1 ? segE : '');

    /* mapa de calor */
    const gd = J.gastosPorDia(m, J.ui.calTudo), diaSel = J.ui.calDia ? gd.dias[J.ui.calDia - 1] : null;
    const segC = `<div class="seg mini-seg" role="group" aria-label="Gastos no mapa">${[['0', 'Dia a dia'], ['1', 'Tudo']].map((o) => `<button class="${(o[0] === '1') === !!J.ui.calTudo ? 'on' : ''}" data-act="caltudo" data-v="${o[0]}" aria-pressed="${(o[0] === '1') === !!J.ui.calTudo}">${o[1]}</button>`).join('')}</div>`;
    const calor = J.secao('Gastos por dia', J.calor(gd, J.ui.calDia) + (diaSel
      ? `<div class="cal-dia"><div class="mini-row"><b>${J.dia(diaSel.data)}</b><b class="num">${J.fmt(diaSel.total)}</b></div>${diaSel.itens.length ? diaSel.itens.map((x) => `<div class="mini-row sm"><span><i class="dot" style="background:${(J.CAT[x.cat] || J.CAT.outros).cor}"></i>${J.esc(x.desc)}</span><span class="num">${J.fmt(x.valor)}</span></div>`).join('') : '<p class="muted sm">Sem gastos neste dia.</p>'}</div>`
      : `<p class="muted sm">${J.ui.calTudo ? 'Variáveis, fixos e parcelas, na data de cada um.' : 'Só gastos variáveis; fixos e parcelas ficam em "Tudo".'} Toque em um dia para ver os gastos.</p>`), segC);

    const linha2 = `<div class="grid g2">
      ${evolucao}
      ${calor}</div>
      <div class="grid">${J.secao('Próximas contas', listaContas(prox, 'Nada vence nos próximos 15 dias.') + (venc.length ? '<h3 class="sub late">Vencidas</h3>' + listaContas(venc, '') : ''), '<button class="link" data-act="tab" data-tab="planejamento">Planejamento</button>')}
    </div>`;

    /* faturas, metas, orçamento */
    const faturas = D.cartoes.length ? D.cartoes.map((c) => { const f = J.fatura(c, m); return `<div class="mini-row"><span>${J.svg('card', 16)} ${J.esc(c.nome)}</span><b class="num">${J.fmt(f.total)}</b></div>${c.limite ? J.progresso(f.uso, f.uso > 0.8 ? 'var(--neg)' : 'var(--gold)') : ''}<small class="muted">vence ${J.dia(f.venc)} · ${f.paga ? 'paga' : 'em aberto'}</small>`; }).join('') : J.vazioBox('Nenhum cartão cadastrado.', '<button class="btn sm ghost" data-act="tab" data-tab="cartoes">Cadastrar cartão</button>');
    const metas = D.metas.length ? D.metas.slice(0, 3).map((g) => { const p = J.planoMeta(g); return `<div class="mini-row"><span>${p.atingida ? J.selo(18) : ''}${J.esc(g.nome)}</span><b class="num">${J.pct(g.alvo ? g.guardado / g.alvo * 100 : 0)}</b></div>${J.progresso(p.fr, p.atingida ? 'var(--pos)' : 'var(--gold)')}<small class="muted">${p.atingida ? 'Meta batida' : `${J.fmt(g.guardado)} de ${J.fmt(g.alvo)}${p.porMes ? ` · guardar ${J.fmt(p.porMes)} por mês` : ''}`}</small>`; }).join('') : J.vazioBox('Nenhuma meta criada.', '<button class="btn sm ghost" data-act="tab" data-tab="metas">Criar meta</button>');
    const orcT = J.orcTotal();
    const orc = orcT ? `<div class="mini-row"><span>Usado</span><b class="num">${J.fmt(k.totDesp)} / ${J.fmt(orcT)}</b></div>${J.progresso(k.totDesp / orcT, k.totDesp > orcT ? 'var(--neg)' : 'var(--pos)')}<small class="muted">${k.totDesp > orcT ? `${J.fmt(k.totDesp - orcT)} acima do orçamento` : `${J.fmt(orcT - k.totDesp)} disponíveis`}</small>` +
      J.porCategoria(k.desp).filter((r) => r.orc).sort((a, b) => b.uso - a.uso).slice(0, 3).map((r) => `<div class="mini-row sm"><span><i class="dot" style="background:${r.c.cor}"></i>${r.c.nome}</span><span class="num ${r.uso > 1 ? 'v-out' : r.uso >= 0.8 ? 'gold' : ''}">${r.uso >= 0.8 ? '⚠\uFE0E ' : ''}${Math.round(r.uso * 100)}%</span></div>`).join('')
      : J.vazioBox('Defina um orçamento por categoria.', '<button class="btn sm ghost" data-act="tab" data-tab="planejamento">Definir orçamento</button>');
    const linha3 = `<div class="grid g3">${J.secao('Faturas de cartões', `<div class="mini">${faturas}</div>`)}${J.secao('Metas financeiras', `<div class="mini">${metas}</div>`)}${J.secao('Orçamento mensal', `<div class="mini">${orc}</div>`)}</div>`;

    /* últimas movimentações */
    const movs = k.rec.concat(k.desp).sort(J.porData).slice(0, 7);
    const ultimas = J.secao('Últimas movimentações', movs.length ? `<div class="tbl"><table class="t-mov compact"><tbody>${movs.map((t) => J.linhaMov(t, true)).join('')}</tbody></table></div>` : J.vazioBox('Sem movimentações neste mês.'), '<button class="link" data-act="tab" data-tab="lancamentos">Ver todas</button>');

    return `<div class="grid hero-row">${hero}${ia}</div>${kpis}${graficos}${linha2}${linha3}${ultimas}`;
  };
})(window.J);
