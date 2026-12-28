/* Jarvis Finanças · Planejamento mensal, Metas e Relatórios */
'use strict';
(function (J) {
  J.views = J.views || {};

  J.listaContas = (l, vazio) => (l.length ? `<ul class="bills">${l.map((d) => { const n = J.diasAte(d.data); return `<li>${J.btnPago(d)}<div><b>${J.esc(d.desc)}</b><small>${J.dia(d.data)} · ${J.esc(d.pag || '')}</small></div><span class="when ${n < 0 ? 'late' : n <= 3 ? 'soon' : ''}">${n < 0 ? `${-n}d atrasada` : n === 0 ? 'hoje' : `em ${n}d`}</span><b class="num">${J.fmt(d.valor)}</b></li>`; }).join('')}</ul>` : `<p class="muted pad-s">${vazio}</p>`);

  /* ---- Planejamento mensal ---- */
  J.views.planejamento = () => {
    const m = J.ui.mes, k = J.doMes(m), cats = {};
    J.porCategoria(k.desp).forEach((r) => { cats[r.c.id] = r.total; });
    const livre = J.r2(k.totPrev - k.totFix - k.totParc), orcT = J.orcTotal();
    const resumo = `<div class="grid g4">
      ${J.kpi('Renda prevista', J.fmt(k.totPrev), `${J.fmt(k.totRec)} já recebido`, 'down', 'pos')}
      ${J.kpi('Fixos + parcelas', J.fmt(J.r2(k.totFix + k.totParc)), 'compromissos já assumidos', 'calendar', 'neg')}
      ${J.kpi('Livre para o dia a dia', J.fmt(livre), 'renda prevista − fixos − parcelas', 'wallet', livre >= 0 ? 'pos' : 'neg')}
      ${J.kpi('Orçamento definido', orcT ? J.fmt(orcT) : '—', orcT ? `${J.fmt(k.totDesp)} gastos até agora` : 'defina abaixo', 'target', 'gold')}
    </div>`;
    const linhas = J.CATS.map((c) => {
      const g = cats[c.id] || 0, o = J.orcamento(c.id), uso = o ? g / o : 0;
      return `<div class="orc-row"><span class="orc-n"><i class="dot" style="background:${c.cor}"></i>${c.nome}</span>
        <label class="orc-in"><span class="sr">Orçamento de ${c.nome}</span><input name="orc_${c.id}" inputmode="numeric" data-money placeholder="sem limite" value="${o ? J.fmtNum(o) : ''}"></label>
        <div class="orc-b">${o ? J.progresso(uso, uso > 1 ? 'var(--neg)' : uso >= 0.8 ? 'var(--gold)' : 'var(--pos)') : '<div class="prog"></div>'}<small class="muted"><span class="num">${J.fmt(g)}</span>${o ? ` de ${J.fmt(o)} · ${uso > 1 ? `<span class="v-out">${J.fmt(g - o)} acima</span>` : `${uso >= 0.8 ? `<span class="gold">${Math.round(uso * 100)}% usado</span>, ` : ''}${J.fmt(o - g)} disponíveis`}` : ' gastos'}</small></div></div>`;
    }).join('');
    const orc = `<form data-form="orc" class="orc">${linhas}<div class="m-act"><span class="muted sm">O orçamento vale para todos os meses. O Jarvis avisa ao chegar a 80% e ao passar do limite.</span><button class="btn" type="submit">Salvar orçamento</button></div></form>`;
    const faturas = J.dados.cartoes.map((c) => { const f = J.fatura(c, m); return { desc: 'Fatura ' + c.nome, data: f.venc, valor: f.total, paga: f.paga }; }).filter((f) => f.valor > 0);
    return `${resumo}
      <div class="grid g2 g-side">
        ${J.secao('Orçamento por categoria', orc)}
        <div class="stack">
          ${J.secao('Próximas contas (15 dias)', J.listaContas(J.proximasContas(), 'Nada vence nos próximos 15 dias.'))}
          ${J.secao('Vencidas', J.listaContas(J.contasVencidas(), 'Nenhuma conta vencida.'))}
          ${J.secao('Faturas de cartão do mês', faturas.length ? `<div class="mini">${faturas.map((f) => `<div class="mini-row"><span>${J.svg('card', 16)} ${J.esc(f.desc)} · ${J.dia(f.data)}</span><b class="num">${J.fmt(f.valor)}</b></div>`).join('')}</div>` : '<p class="muted pad-s">Nenhuma fatura com lançamentos neste mês.</p>', '<button class="link" data-act="tab" data-tab="cartoes">Cartões</button>')}
        </div>
      </div>`;
  };

  /* ---- Metas financeiras + simulador ---- */
  const PERFIS = { conservador: { nome: 'Conservador', taxa: 0.09 }, moderado: { nome: 'Moderado', taxa: 0.11 }, arrojado: { nome: 'Arrojado', taxa: 0.13 } };
  const OPCOES = [
    { nome: 'Reserva de emergência', tipo: 'Tesouro Selic · CDB liquidez diária', desc: 'Primeiro passo: de 6 a 12 meses do seu custo de vida em algo seguro e com resgate rápido.', risco: 'Baixo', liq: 'Diária' },
    { nome: 'CDB, LCI e LCA', tipo: 'Renda fixa', desc: 'Títulos de bancos com garantia do FGC até R$ 250 mil por instituição. LCI e LCA são isentas de IR para pessoa física.', risco: 'Baixo', liq: 'No vencimento' },
    { nome: 'Tesouro IPCA+', tipo: 'Tesouro Direto', desc: 'Protege da inflação no longo prazo. Bom para aposentadoria e metas distantes.', risco: 'Médio', liq: 'D+1 (com oscilação)' },
    { nome: 'Fundos imobiliários', tipo: 'FIIs · Bolsa', desc: 'Renda mensal vinda de aluguéis de imóveis comerciais, galpões e shoppings.', risco: 'Médio', liq: 'D+2 (bolsa)' },
    { nome: 'ETFs e ações', tipo: 'Renda variável', desc: 'Fundos de índice e empresas da bolsa. Para horizontes de 5 anos ou mais.', risco: 'Alto', liq: 'D+2 (bolsa)' },
    { nome: 'Previdência privada', tipo: 'PGBL · VGBL', desc: 'Para aposentadoria, com vantagem fiscal e planejamento sucessório.', risco: 'Varia', liq: 'Longo prazo' }
  ];
  J.ui.sim = J.ui.sim || { aporte: '300', anos: '5', perfil: 'moderado' };
  J.simulacao = () => {
    const s = J.ui.sim, pf = PERFIS[s.perfil] || PERFIS.moderado, aporte = J.parse(s.aporte), n = (+s.anos || 1) * 12, i = Math.pow(1 + pf.taxa, 1 / 12) - 1;
    const final = J.r2(aporte * ((Math.pow(1 + i, n) - 1) / i)), investido = J.r2(aporte * n);
    return { pf, final, investido, ganho: J.r2(final - investido) };
  };
  J.simResultado = () => {
    const r = J.simulacao();
    return `<div class="grid g3 sim-r"><div class="box"><span class="lbl">Você investe</span><b class="num">${J.fmtReal(r.investido)}</b></div>
      <div class="box"><span class="lbl">Rendimento simulado</span><b class="num gold">${J.fmtReal(r.ganho)}</b></div>
      <div class="box hl"><span class="lbl">Valor no fim do prazo</span><b class="num v-in">${J.fmtReal(r.final)}</b></div></div>`;
  };

  J.views.metas = () => {
    const D = J.dados, k = J.doMes(J.ui.mes), s = J.ui.sim;
    const form = `<form class="form" data-form="meta" autocomplete="off">
      ${J.campo('Nome da meta', J.inp('nome', 'required placeholder="Ex.: Reserva de emergência, viagem"'), 'full')}
      ${J.campo('Valor alvo (R$)', J.money('alvo', null, true))}
      ${J.campo('Já guardado (R$)', J.money('guardado'))}
      ${J.campo('Prazo', `<input name="prazo" type="month" value="${J.addMeses(J.MES_ATUAL, 12)}">`)}
      <div class="m-act"><button class="btn" type="submit">${J.svg('plus', 16, 2.2)} Criar meta</button></div></form>`;
    const metas = D.metas.length ? `<div class="grid g2">${D.metas.map((g) => {
      const p = J.planoMeta(g);
      const situ = p.atingida ? `<div class="meta-ok">${J.selo(34)}<div><b>Meta batida!</b><small>${g.conquistadaEm ? `Conquistada em ${J.dia(g.conquistadaEm)}/${g.conquistadaEm.slice(0, 4)}` : 'Conquista registrada'}</small></div></div>`
        : p.vencida ? `<div class="meta-mes aviso"><span>O prazo (${J.nomeMes(g.prazo).toLowerCase()}) passou</span><button class="link" data-act="editmeta" data-id="${g.id}">Definir nova data</button></div>`
          : p.porMes ? `<div class="meta-mes"><span>Guardar por mês até ${J.nomeMes(g.prazo).toLowerCase()}</span><b class="num">${J.fmt(p.porMes)}</b></div>` : `<div class="meta-mes"><span>Sem data definida</span><button class="link" data-act="editmeta" data-id="${g.id}">Definir data</button></div>`;
      return `<article class="card goal${p.atingida ? ' batida' : ''}"><header class="card-h"><h2>${J.svg('target', 18)} ${J.esc(g.nome)}</h2><span class="acts"><button class="icon-btn sm" data-act="editmeta" data-id="${g.id}" aria-label="Editar meta ${J.esc(g.nome)}" title="Editar">${J.svg('edit', 16)}</button><button class="icon-btn sm" data-act="del" data-k="metas" data-id="${g.id}" aria-label="Excluir meta ${J.esc(g.nome)}" title="Excluir">${J.svg('trash', 16)}</button></span></header>
        <div class="mini-row"><b class="num">${J.fmt(g.guardado)}</b><span class="muted">de ${J.fmt(g.alvo)}</span></div>${J.progresso(p.fr, p.atingida ? 'var(--pos)' : 'var(--gold)')}
        <small class="muted">${J.pct(p.fr * 100)}${p.atingida ? ' do alvo' : ` · faltam ${J.fmt(p.falta)}${p.meses ? ` · ${p.meses} ${p.meses === 1 ? 'mês' : 'meses'}` : ''}`}</small>${situ}
        ${p.atingida ? '' : `<button class="btn sm ghost" data-act="aporte" data-id="${g.id}">${J.svg('plus', 16, 2.2)} Registrar valor guardado</button>`}</article>`;
    }).join('')}</div>` : J.secao('Suas metas', J.vazioBox('Nenhuma meta ainda. Crie a primeira abaixo, como uma reserva de emergência.'));
    const sim = `<form class="form" data-form="sim" autocomplete="off">
        ${J.campo('Aporte mensal (R$)', `<input name="aporte" inputmode="numeric" data-money value="${J.fmtNum(J.parse(s.aporte))}">`)}
        ${J.campo('Prazo', `<select name="anos">${J.opts([['1', '1 ano'], ['3', '3 anos'], ['5', '5 anos'], ['10', '10 anos'], ['20', '20 anos']].map((o) => ({ id: o[0], nome: o[1] })), s.anos)}</select>`)}
        ${J.campo('Perfil', `<select name="perfil">${J.opts(Object.keys(PERFIS).map((p) => ({ id: p, nome: `${PERFIS[p].nome} · ${Math.round(PERFIS[p].taxa * 100)}% a.a.` })), s.perfil)}</select>`)}
      </form><div id="sim-r">${J.simResultado()}</div>
      <p class="muted sm"><em class="est">simulação</em> Taxas ilustrativas e fixas, antes de impostos. Não é recomendação de investimento.</p>`;
    const opcoes = `<div class="grid g3">${OPCOES.map((o) => `<article class="opt"><span class="cat-tag">${o.tipo}</span><h3>${o.nome}</h3><p>${o.desc}</p><div class="opt-m"><span>Risco <b>${o.risco}</b></span><span>Liquidez <b>${o.liq}</b></span></div></article>`).join('')}</div>`;
    const r = J.reserva();
    const segM = `<div class="seg" role="group" aria-label="Meses de reserva">${[3, 6, 12].map((n) => `<button class="${n === r.meses ? 'on' : ''}" data-act="resmeses" data-v="${n}" aria-pressed="${n === r.meses}">${n} meses</button>`).join('')}</div>`;
    const reserva = J.secao('Reserva de emergência', r.custo ? `<div class="grid g3 sim-r">
        <div class="box"><span class="lbl">Gastos fixos por mês</span><b class="num">${J.fmt(r.custo)}</b></div>
        <div class="box"><span class="lbl">Reserva ideal (${r.meses} meses)</span><b class="num gold">${J.fmt(r.alvo)}</b></div>
        <div class="box hl"><span class="lbl">Fôlego hoje</span><b class="num ${r.folego >= r.meses ? 'v-in' : ''}">${r.meta ? (r.folego < 1 ? 'menos de 1 mês' : `${(Math.floor(r.folego * 10) / 10).toLocaleString('pt-BR')} ${r.folego < 2 ? 'mês' : 'meses'}`) : '—'}</b></div></div>
      ${r.meta ? `${J.progresso(r.fr, r.fr >= 1 ? 'var(--pos)' : 'var(--gold)')}<p class="muted sm">${J.fmt(r.guardado)} guardados na meta "${J.esc(r.meta.nome)}" (${J.pct(Math.min(100, r.fr * 100))} da reserva ideal).${Math.abs(r.meta.alvo - r.alvo) > 0.5 ? ` O alvo da meta está em ${J.fmt(r.meta.alvo)}. <button class="link" data-act="rescriar">Atualizar para ${J.fmt(r.alvo)}</button>` : ''}</p>`
        : `<p class="muted sm">Crie a meta para acompanhar quanto já guardou. Ela usa os aportes que você registrar.</p><div class="w-steps"><button class="btn sm" data-act="rescriar">${J.svg('plus', 16, 2.2)} Criar meta da reserva</button></div>`}
      <p class="muted sm">Base: os gastos fixos de ${J.mesNome(J.MES_ATUAL).toLowerCase()}. Guarde em algo seguro e com resgate no mesmo dia, como Tesouro Selic ou CDB de liquidez diária.</p>`
      : J.vazioBox('Cadastre seus gastos fixos para calcular a reserva ideal.'), segM);
    const porMes = J.guardarPorMes(), livre = J.analise(J.MES_ATUAL).livre, batidas = D.metas.filter((g) => J.planoMeta(g).atingida).length;
    const plano = D.metas.length ? `<div class="grid g3 k3">
      ${J.kpi('Guardar por mês, no total', J.fmt(porMes), porMes ? 'para cumprir todas as metas com data' : 'nenhuma meta aberta com data', 'target', 'gold')}
      ${J.kpi('Sobra prevista neste mês', J.fmt(livre), porMes ? (livre >= porMes ? 'estimativa: cobre o plano das metas' : `estimativa: faltam ${J.fmt(J.r2(porMes - Math.max(0, livre)))} para o plano`) : 'estimativa', 'wallet', livre >= porMes ? 'pos' : 'neg')}
      ${J.kpi('Metas batidas', `${batidas} de ${D.metas.length}`, batidas ? 'parabéns!' : 'a primeira vem aí', 'check', 'pos')}</div>` : '';
    return `${plano}${metas}${reserva}
      <div class="grid g2">${J.secao('Criar meta', form)}${J.secao('Simulador de investimento', sim, k.saldo > 0 ? `<span class="muted sm">Sobra de ${J.mesNome(k.m).toLowerCase()}: ${J.fmt(k.saldo)}</span>` : '')}</div>
      ${J.secao('Onde investir: opções', opcoes)}`;
  };

  /* ---- Relatórios ---- */
  J.views.relatorios = () => {
    const ano = J.ui.mes.slice(0, 4), meses = J.anoDados(ano), com = meses.filter((r) => r.temDados);
    const T = { rec: 0, prev: 0, fix: 0, vari: 0, parc: 0, desp: 0 };
    meses.forEach((r) => { T.rec += r.totRec; T.prev += r.totPrev; T.fix += r.totFix; T.vari += r.totVar; T.parc += r.totParc; T.desp += r.totDesp; });
    Object.keys(T).forEach((x) => { T[x] = J.r2(T[x]); });
    const saldo = J.r2(T.rec - T.desp), n = Math.max(1, com.length);
    const sel = `<div class="period sm" role="group" aria-label="Ano"><button data-act="ano" data-d="-1" aria-label="Ano anterior">${J.svg('prev', 16)}</button><span>${ano}</span><button data-act="ano" data-d="1" aria-label="Próximo ano">${J.svg('next', 16)}</button></div>`;
    if (!com.length) return `<div class="rel-h">${sel}</div>${J.secao('Relatório de ' + ano, J.vazioBox('Nenhum lançamento em ' + ano + '.'))}`;
    const todas = [].concat(...meses.map((r) => r.desp));
    const tabela = `<div class="tbl"><table class="t-sum t-ano"><thead><tr><th>Mês</th><th class="r">Recebido</th><th class="r">Fixos</th><th class="r">Variáveis</th><th class="r">Parcelas</th><th class="r">Despesas</th><th class="r">Saldo</th></tr></thead><tbody>${meses.map((r) => `<tr class="${r.temDados ? '' : 'dim'}${r.m === J.ui.mes ? ' cur' : ''}"><td data-l="Mês"><button class="link" data-act="mes" data-m="${r.m}">${J.mesNome(r.m)}</button></td><td data-l="Recebido" class="r num v-in">${J.fmt(r.totRec)}</td><td data-l="Fixos" class="r num">${J.fmt(r.totFix)}</td><td data-l="Variáveis" class="r num">${J.fmt(r.totVar)}</td><td data-l="Parcelas" class="r num">${J.fmt(r.totParc)}</td><td data-l="Despesas" class="r num v-out">${J.fmt(r.totDesp)}</td><td data-l="Saldo" class="r num ${r.saldo >= 0 ? 'v-in' : 'v-out'}">${J.fmt(r.saldo)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td>Total</td><td class="r num v-in">${J.fmt(T.rec)}</td><td class="r num">${J.fmt(T.fix)}</td><td class="r num">${J.fmt(T.vari)}</td><td class="r num">${J.fmt(T.parc)}</td><td class="r num v-out">${J.fmt(T.desp)}</td><td class="r num ${saldo >= 0 ? 'v-in' : 'v-out'}">${J.fmt(saldo)}</td></tr></tfoot></table></div>`;
    const comp = T.desp ? `<div class="split"><i style="width:${T.fix / T.desp * 100}%;background:#60A5FA" data-tip="Fixos: ${J.fmt(T.fix)}"></i><i style="width:${T.vari / T.desp * 100}%;background:#A78BFA" data-tip="Variáveis: ${J.fmt(T.vari)}"></i><i style="width:${T.parc / T.desp * 100}%;background:var(--gold)" data-tip="Parcelas: ${J.fmt(T.parc)}"></i></div>
      <div class="grid g3 sim-r"><div class="box"><span class="lbl"><i class="dot" style="background:#60A5FA"></i>Fixos</span><b class="num">${J.fmt(T.fix)}</b><small class="muted">${J.pct(T.fix / T.desp * 100)} · ${J.fmt(T.fix / n)}/mês</small></div><div class="box"><span class="lbl"><i class="dot" style="background:#A78BFA"></i>Variáveis</span><b class="num">${J.fmt(T.vari)}</b><small class="muted">${J.pct(T.vari / T.desp * 100)} · ${J.fmt(T.vari / n)}/mês</small></div><div class="box"><span class="lbl"><i class="dot" style="background:var(--gold)"></i>Parcelas</span><b class="num">${J.fmt(T.parc)}</b><small class="muted">${J.pct(T.parc / T.desp * 100)} · ${J.fmt(T.parc / n)}/mês</small></div></div>` : J.vazioBox('Sem despesas no ano.');
    const cv = J.comparativo(J.ui.mes), k = cv.k, ant = cv.ant, cmp = cv.ok ? cv.cats : [];
    const compMes = cmp.length ? `<div class="tbl"><table class="t-sum"><thead><tr><th>Categoria</th><th class="r">${J.curtoMes(ant.m)}</th><th class="r">${J.curtoMes(k.m)}</th><th class="r">Diferença</th></tr></thead><tbody>${cmp.map((x) => `<tr><td data-l="Categoria"><i class="dot" style="background:${x.c.cor}"></i> ${x.c.nome}</td><td data-l="${J.curtoMes(ant.m)}" class="r num">${J.fmt(x.antes)}</td><td data-l="${J.curtoMes(k.m)}" class="r num">${J.fmt(x.atual)}</td><td data-l="Diferença" class="r num ${x.dif > 0 ? 'v-out' : x.dif < 0 ? 'v-in' : ''}">${x.dif > 0 ? '+' : x.dif < 0 ? '−' : ''}${J.fmt(Math.abs(x.dif))}</td></tr>`).join('')}</tbody></table></div>` : cv.ok ? J.vazioBox('Sem despesas nestes dois meses.') : J.vazioBox(cv.motivo === 'mes-vazio' ? `Ainda não há lançamentos em ${J.nomeMes(k.m).toLowerCase()}.` : `${J.nomeMes(ant.m)} não tem receitas lançadas, então não há base para comparar.`, cv.motivo === 'mes-vazio' ? '' : `<button class="btn sm ghost" data-act="mesd" data-d="-1">Ir para ${J.mesNome(ant.m).toLowerCase()}</button>`);
    const resumoMes = cv.ok ? J.secao(`${J.mesNome(k.m)} x ${J.mesNome(ant.m).toLowerCase()}`, `<div class="cmp">${cv.linhas.map((l) => `<div class="box"><span class="lbl">${l.rot}</span><b class="num">${J.fmt(l.atual)}</b><small class="${l.dif === 0 ? 'muted' : (l.dif > 0) !== l.inverso ? 'v-in' : 'v-out'}">${l.dif === 0 ? 'igual' : `${l.dif > 0 ? '▲ +' : '▼ −'}${J.fmt(Math.abs(l.dif))}${l.v != null ? ` (${J.pct(Math.abs(l.v))})` : ''}`}</small><small class="muted">antes ${J.fmt(l.antes)}</small></div>`).join('')}</div>
      ${cv.ins.length ? `<ul class="ins">${cv.ins.map((i) => `<li><span class="ins-ic ${i.tom}">${J.svg(i.tom === 'ok' ? 'check' : 'alert', 16)}</span><div><b>${J.esc(i.t)}</b><p>${J.esc(i.d)}</p></div></li>`).join('')}</ul>` : ''}`, cv.andamento ? '<span class="muted sm">mês em andamento</span>' : '') : '';
    return `<div class="rel-h">${sel}<div class="w-steps"><button class="btn sm ghost" data-act="pdf">${J.svg('file', 16)} PDF de ${J.mesNome(J.ui.mes).toLowerCase()}</button><button class="btn sm ghost" data-act="xlsx">${J.svg('download', 16)} Planilha de ${ano}</button></div></div>
      <div class="grid g4">
        ${J.kpi('Recebido no ano', J.fmt(T.rec), `média de ${J.fmt(T.rec / n)} por mês`, 'down', 'pos')}
        ${J.kpi('Despesas no ano', J.fmt(T.desp), `média de ${J.fmt(T.desp / n)} por mês`, 'up', 'neg')}
        ${J.kpi('Saldo do ano', J.fmt(saldo), T.rec ? `${J.pct(saldo / T.rec * 100)} da renda guardada` : '', 'wallet', saldo >= 0 ? 'pos' : 'neg')}
        ${J.kpi('Meses com lançamentos', `${com.length}`, `de 12 em ${ano}`, 'calendar', '')}
      </div>
      ${resumoMes}
      <div class="grid g2">${J.secao('Receitas x despesas em ' + ano, J.barrasComparativo(meses))}${J.secao('Despesas por categoria no ano', J.donut(J.porCategoria(todas), ano))}</div>
      <div class="grid g2">${J.secao('Fixos x variáveis x parcelas', comp)}${J.secao(`Comparação: ${J.mesNome(ant.m).toLowerCase()} x ${J.mesNome(k.m).toLowerCase()}`, compMes)}</div>
      ${J.secao('Mês a mês', tabela)}`;
  };

  J.baixarCSV = () => {
    const ano = J.ui.mes.slice(0, 4), rows = [['Data', 'Tipo', 'Descrição', 'Categoria', 'Conta / Banco', 'Previsto', 'Valor', 'Status']];
    J.anoDados(ano).forEach((r) => {
      r.rec.forEach((x) => rows.push([x.data, x.fixa ? 'Receita fixa' : 'Receita', x.desc, x.tipo, x.pag || '', x.valor, x.recebido, x.recebido >= x.valor ? 'Recebido' : 'Pendente']));
      r.fix.forEach((x) => rows.push([x.data, 'Despesa fixa', x.desc, J.CAT[x.cat].nome, x.pag || '', x.valor, -x.valor, x.pago ? 'Pago' : 'Pendente']));
      r.vari.forEach((x) => rows.push([x.data, 'Despesa variável', x.desc, J.CAT[x.cat].nome, x.pag || '', x.valor, -x.valor, x.pago ? 'Pago' : 'Pendente']));
      r.parc.forEach((x) => rows.push([x.data, `Parcela ${x.i}/${x.n}`, x.desc, J.CAT[x.cat].nome, x.pag || '', x.valor, -x.valor, x.pago ? 'Pago' : 'Pendente']));
    });
    const csv = '﻿' + rows.map((l) => l.map((c) => (typeof c === 'number' ? String(J.r2(c)).replace('.', ',') : '"' + String(c).replace(/"/g, '""') + '"')).join(';')).join('\n');
    J.baixar(`jarvis-${ano}.csv`, csv, 'text/csv;charset=utf-8');
  };
})(window.J);

/* ---- Fluxo de caixa projetado ---- */
(function (J) {
  const DIAS_SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const diaSem = (d) => DIAS_SEM[new Date(d + 'T12:00').getDay()];

  /* Linha do saldo projetado; abaixo de zero fica vermelho */
  J.linhaFluxo = (f) => {
    const W = 560, H = 190, P = 20, total = Math.max(1, f.dias);
    const pts = [{ i: 0, v: f.inicio, data: J.HOJE }].concat(f.porDia.map((g) => ({ i: J.diasAte(g.data), v: g.saldo, data: g.data })));
    pts.push({ i: total, v: f.final, data: f.fim });
    const vals = pts.map((p) => p.v), min = Math.min(0, ...vals), max = Math.max(1, ...vals);
    const x = (i) => P + i / total * (W - 2 * P), y = (v) => H - P - (v - min) / (max - min || 1) * (H - 2 * P);
    let d = `M${x(0).toFixed(1)} ${y(pts[0].v).toFixed(1)}`;
    for (let k = 1; k < pts.length; k++) d += ` H${x(pts[k].i).toFixed(1)} V${y(pts[k].v).toFixed(1)}`;
    const z = y(0).toFixed(1);
    const dots = f.porDia.map((g) => `<path d="M${x(J.diasAte(g.data)).toFixed(1)} ${y(g.saldo).toFixed(1)}h.01" vector-effect="non-scaling-stroke" class="fx-pt${g.saldo < 0 ? ' neg' : ''}" data-tip="${J.esc(`${J.dia(g.data)}: saldo ${J.fmt(g.saldo)}`)}"/>`).join('');
    const marcas = [0, Math.round(total / 3), Math.round(2 * total / 3), total].map((i) => `<span>${J.dia(J.addDias(J.HOJE, i))}</span>`).join('');
    return `<div class="line fluxo-l"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Saldo projetado dia a dia">
      <defs><clipPath id="fxAcima"><rect x="0" y="0" width="${W}" height="${z}"/></clipPath><clipPath id="fxAbaixo"><rect x="0" y="${z}" width="${W}" height="${H}"/></clipPath></defs>
      <line x1="${P}" x2="${W - P}" y1="${z}" y2="${z}" class="zero"/>
      <path d="${d}" class="ln" fill="none" clip-path="url(#fxAcima)"/><path d="${d}" class="ln ln-neg" fill="none" clip-path="url(#fxAbaixo)"/>${dots}</svg>
      <div class="xl">${marcas}</div></div>`;
  };

  J.views.fluxo = () => {
    const dias = J.ui.fluxoDias || 30, f = J.fluxoProjetado(dias);
    const seg = `<div class="seg" role="group" aria-label="Horizonte">${[30, 60, 90].map((n) => `<button class="${n === dias ? 'on' : ''}" data-act="fluxodias" data-d="${n}" aria-pressed="${n === dias}">${n} dias</button>`).join('')}</div>`;
    const partida = f.temContas ? `saldo das contas no fim de ${J.mesNome(J.addMeses(J.MES_ATUAL, -1)).toLowerCase()} + o que entrou e saiu em ${J.mesNome(J.MES_ATUAL).toLowerCase()} até hoje` : `só o que entrou e saiu em ${J.mesNome(J.MES_ATUAL).toLowerCase()} até hoje`;
    const aviso = f.negativo
      ? `<div class="fx-alert erro">${J.svg('alert', 20)}<div><b>Dia ${J.dia(f.negativo.data)} o saldo fica negativo</b><p>Pela projeção, chega a ${J.fmt(f.negativo.v)} nesse dia${f.menor.v < f.negativo.v ? `, e o ponto mais baixo é ${J.fmt(f.menor.v)} em ${J.dia(f.menor.data)}` : ''}. Vale adiar ou negociar alguma conta antes dessa data.</p></div></div>`
      : `<div class="fx-alert ok">${J.svg('check', 20)}<div><b>O saldo fica positivo nos próximos ${dias} dias</b><p>O ponto mais baixo é ${J.fmt(f.menor.v)} em ${J.dia(f.menor.data)}.</p></div></div>`;
    const kpis = `<div class="grid g4">
      ${J.kpi('Ponto de partida', J.fmt(f.inicio), 'hoje', 'wallet', f.inicio >= 0 ? 'pos' : 'neg')}
      ${J.kpi('Entradas previstas', J.fmt(f.entradas), `até ${J.dia(f.fim)}`, 'down', 'pos')}
      ${J.kpi('Saídas previstas', J.fmt(f.saidas), f.atrasadas ? `inclui ${f.atrasadas} ${f.atrasadas === 1 ? 'vencida' : 'vencidas'} contadas hoje` : `até ${J.dia(f.fim)}`, 'up', 'neg')}
      ${J.kpi('Saldo em ' + J.dia(f.fim), J.fmt(f.final), 'estimativa', 'trend', f.final >= 0 ? 'pos' : 'neg')}
    </div>`;
    const lista = f.porDia.length ? `<div class="fx-dias">${f.porDia.map((g) => `<div class="fx-dia"><header><b>${diaSem(g.data)}, ${J.dia(g.data)}</b>${J.diasAte(g.data) === 0 ? J.pill('hoje', 'neutro') : ''}<span class="num ${g.saldo < 0 ? 'v-out' : ''}">saldo ${J.fmt(g.saldo)}</span></header>
        ${g.itens.map((e) => `<div class="fx-i"><span>${J.esc(e.desc)}${e.atrasada ? ' ' + J.pill('vencida', 'erro') : ''}<small>${J.esc(e.pag || '')}</small></span><b class="num ${e.valor > 0 ? 'v-in' : 'v-out'}">${e.valor > 0 ? '+' : '−'} ${J.fmt(Math.abs(e.valor))}</b></div>`).join('')}</div>`).join('')}</div>`
      : J.vazioBox(`Nenhuma entrada ou conta prevista nos próximos ${dias} dias.`);
    return `${aviso}${kpis}
      ${J.secao(`Saldo projetado · próximos ${dias} dias <em class="est">estimativa</em>`, J.linhaFluxo(f) + `<p class="muted sm">Ponto de partida: ${partida}.${f.temContas ? '' : ' <button class="link" data-act="tab" data-tab="contas">Cadastre suas contas com o saldo</button> para a projeção partir do dinheiro que você tem de verdade.'} Previsões de receita que já passaram da data e não foram marcadas como recebidas ficam de fora. Compras em cartão cadastrado saem no vencimento da fatura.</p>`, seg)}
      ${J.secao('Dia a dia', lista)}`;
  };
})(window.J);
