/* Jarvis Finance · Orçamento do mês, Metas e Fluxo de caixa */
'use strict';
(function (J) {


  /* ---- Orçamento do mês ---- */
  J.barraUso = (uso) => J.progresso(uso, uso > 1 ? 'var(--neg)' : uso >= 0.8 ? 'var(--gold)' : 'var(--pos)');
  J.views.planejamento = () => {
    const m = J.ui.mes, k = J.doMes(m), livre = J.r2(k.totPrev - k.totFix - k.totParc), orcT = J.orcTotal();
    const resumo = `<div class="grid g4">
      ${J.kpi('Renda prevista', J.fmt(k.totPrev), `${J.fmt(k.totRec)} já recebido`, 'down', 'pos')}
      ${J.kpi('Fixos e parcelas', J.fmt(J.r2(k.totFix + k.totParc)), 'compromissos já assumidos', 'calendar', 'neg')}
      ${J.kpi('Livre para o dia a dia', J.fmt(livre), 'renda prevista − fixos − parcelas', 'wallet', livre >= 0 ? 'pos' : 'neg')}
      ${J.kpi('Orçamento definido', orcT ? J.fmt(orcT) : '—', orcT ? `${J.fmt(k.totDesp)} gastos até agora` : 'defina abaixo', 'target', 'gold')}
    </div>`;
    const cats = J.catsAtivas().filter((c) => c.id !== 'alimentacao').concat(J.CATS.filter((c) => J.orcamento(c.id) && !J.catsAtivas().some((x) => x.id === c.id))), lista = cats.some((c) => c.id === 'alimentacao') ? cats : [J.CAT.alimentacao].concat(cats);
    const linhas = lista.map((c) => {
      const dela = (d) => d.cat === c.id || J.CAT[d.cat].pai === c.id, g = J.soma(k.desp.filter(dela)), o = J.orcamento(c.id), uso = o ? g / o : 0;
      return `<div class="orc-row"><button type="button" class="orc-n" data-act="cat" data-cat="${c.id}"><i class="dot" style="background:${c.cor}"></i><span>${c.nome}${c.id === 'alimentacao' ? '<small>soma mercado, padaria, restaurantes…</small>' : ''}</span></button>
        <label class="orc-in"><span class="sr">Limite de ${c.nome}</span><input name="orc_${c.id}" inputmode="numeric" data-money placeholder="sem limite" value="${o ? J.fmtNum(o) : ''}"></label>
        <div class="orc-b">${o ? J.barraUso(uso) : '<div class="prog"></div>'}<small class="muted"><span class="num">${J.fmt(g)}</span>${o ? ` de ${J.fmt(o)} · ${uso > 1 ? `<span class="v-out">${J.fmt(g - o)} acima</span>` : `${uso >= 0.8 ? `<span class="gold">${Math.round(uso * 100)}% usado</span>, ` : ''}${J.fmt(o - g)} disponíveis`}` : ' gastos'}</small></div></div>`;
    }).join('');
    const orc = `<form data-form="orc" class="orc">${linhas}<div class="m-act"><span class="muted sm">O limite vale para todos os meses. O Jarvis avisa ao chegar a 80% e ao passar.</span><button class="btn" type="submit">Salvar orçamento</button></div></form>`;
    const faturas = J.dados.cartoes.map((c) => J.fatura(c, m)).filter((f) => f.total > 0);
    return `${resumo}<div class="grid g2 g-side">${J.secao('Limite por categoria', orc)}
        <div class="stack">
          ${J.secao('Próximas contas', J.listaContas(J.proximasContas(), 'Nada vence nos próximos 15 dias.'), '<span class="muted sm">15 dias</span>')}
          ${J.contasVencidas().length ? J.secao('Vencidas', J.listaContas(J.contasVencidas(), '')) : ''}
          ${J.secao('Faturas do mês', faturas.length ? `<div class="mini">${faturas.map((f) => `<button type="button" class="mini-row" data-act="fatura" data-id="${f.cartao.id}" data-m="${m}"><span>${J.svg('card', 16)} ${J.esc(f.cartao.nome)} · ${J.dia(f.venc)}</span><b class="num">${J.fmt(f.total)}</b></button>`).join('')}</div>` : '<p class="muted pad-s">Nenhuma fatura com lançamentos neste mês.</p>')}
        </div></div>`;
  };
  J.envios.orc = (g) => { const snap = J.foto(), o = J.dados.config.orc; J.CATS.forEach((c) => { const el = document.querySelector(`[name="orc_${c.id}"]`); if (!el) return; const v = J.parse(g('orc_' + c.id)); if (v > 0) o[c.id] = v; else delete o[c.id]; }); J.mudou('Orçamento salvo.', snap); return false; };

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

  J.modais.meta = (md) => {
    const g = md.id ? J.porId(J.dados.metas, md.id) : null; if (md.id && !g) return '';
    return J.janela(g ? 'Editar meta' : 'Nova meta', `<form class="form" data-form="meta" autocomplete="off" novalidate>
      ${J.campo('Nome da meta', J.inp('nome', `required maxlength="80" placeholder="Ex.: Viagem, reserva de emergência" value="${J.esc(g ? g.nome : '')}"`), 'full')}
      ${J.campo('Valor alvo (R$)', J.money('alvo', g ? g.alvo : null, true))}${J.campo(g ? 'Guardado até agora (R$)' : 'Já guardado (R$)', J.money('guardado', g ? g.guardado : null))}
      ${J.campo('Prazo', `<input name="prazo" type="month" value="${g ? g.prazo || '' : J.addMeses(J.MES_ATUAL, 12)}"><small>Em branco = sem prazo.</small>`)}
      ${J.campo('Descrição', `<textarea name="desc" maxlength="300" rows="2" placeholder="Opcional">${J.esc(g ? g.desc || '' : '')}</textarea>`, 'full')}
      <div class="m-act"><button type="button" class="btn ghost" data-act="fechar">Cancelar</button><button class="btn" type="submit">${g ? 'Salvar' : 'Criar meta'}</button></div></form>`);
  };
  J.modais.aporte = (md) => { const g = J.porId(J.dados.metas, md.id); if (!g) return ''; return J.janela('Registrar contribuição', `<form class="form" data-form="aporte"><p class="muted full">${J.esc(g.nome)} · ${J.fmt(g.guardado)} de ${J.fmt(g.alvo)}</p>${J.campo('Valor (R$)', J.money('valor', null, true))}${J.campo('Data', `<input name="data" type="date" value="${J.HOJE}" max="${J.HOJE}">`)}<div class="full">${J.seg('Tipo', [['1', 'Guardei'], ['-1', 'Retirei']], md.sinal || '1', 'aporsinal')}</div><p class="muted sm full">O Jarvis registra o valor na meta. O dinheiro continua onde você guardou.</p><div class="m-act"><button type="button" class="btn ghost" data-act="fechar">Cancelar</button><button class="btn" type="submit">Salvar</button></div></form>`); };
  J.acoes.aporsinal = (b) => { const v = document.querySelector('.modal [name="valor"]').value; J.ui.modal.sinal = b.getAttribute('data-v'); J.render(); document.querySelector('.modal [name="valor"]').value = v; return false; };
  J.projTexto = (g, porMes) => { const p = J.projecaoMeta(g, porMes); return p ? `Guardando ${J.fmt(porMes)} por mês, você chega lá em <b>${J.nomeMes(p.m).toLowerCase()}</b> (${J.plural(p.meses, 'mês', 'meses')})${g.prazo ? p.m <= g.prazo ? ', dentro do prazo.' : `, ${J.plural(J.mesesEntre(g.prazo, p.m), 'mês', 'meses')} depois do prazo.` : '.'}` : 'Informe quanto pretende guardar por mês.'; };
  J.modais.metadet = (md) => {
    const g = J.porId(J.dados.metas, md.id); if (!g) return ''; const p = J.planoMeta(g), r = J.ritmoMeta(g), sim = md.sim != null ? md.sim : p.porMes || r || J.r2(Math.max(50, p.falta / 12));
    const hist = (g.aportes || []).map((a, i) => ({ a, i })).sort((x, y) => (x.a.data < y.a.data ? 1 : -1));
    let ac = J.r2(g.guardado - J.soma(g.aportes || [])); const pts = [{ label: 'Início', curto: 'início', v: ac }].concat((g.aportes || []).slice().sort((x, y) => (x.data < y.data ? -1 : 1)).map((a) => { ac = J.r2(ac + a.valor); return { label: J.dia(a.data), curto: J.dia(a.data), v: ac }; }));
    return J.janela(J.esc(g.nome), `${g.desc ? `<p class="muted">${J.esc(g.desc)}</p>` : ''}<div><div class="mini-row"><b class="num det-v">${J.fmt(g.guardado)}</b><span class="muted">de ${J.fmt(g.alvo)}</span></div>${J.progresso(p.fr, p.atingida ? 'var(--pos)' : 'var(--gold)')}<p class="muted sm">${J.pct(p.fr * 100)} concluído${p.atingida ? '' : ` · faltam ${J.fmt(p.falta)}`}${g.prazo ? ` · prazo ${J.nomeMes(g.prazo).toLowerCase()}` : ''}</p></div>
      ${p.atingida ? '' : `<div class="box"><span class="lbl">Projeção ${J.est()}</span><p class="sm">${r > 0 ? `No seu ritmo dos últimos 90 dias: ${J.projTexto(g, r)}` : 'Registre contribuições para eu calcular o seu ritmo.'}</p></div>
      <div class="box"><span class="lbl">Simular ${J.est('simulação')}</span><label class="fld"><span>E se eu guardar por mês (R$)</span><input data-input="metasim" data-money inputmode="numeric" value="${J.fmtNum(sim)}"></label><p class="sm" id="metasim-r">${J.projTexto(g, sim)}</p></div>`}
      ${pts.length > 2 ? J.linhaSaldo(pts.slice(-12)) : ''}
      <div><h3 class="sub">Histórico de contribuições</h3>${hist.length ? `<ul class="bills">${hist.map((h) => `<li><div><b>${h.a.valor < 0 ? 'Retirada' : 'Contribuição'}</b><small>${J.dataLonga(h.a.data)}</small></div><b class="num ${h.a.valor < 0 ? 'v-out' : 'v-in'}">${h.a.valor < 0 ? '−' : '+'} ${J.fmt(Math.abs(h.a.valor))}</b>${J.icBtn('trash', 'Excluir contribuição', 'apordel', `data-id="${g.id}" data-i="${h.i}"`)}</li>`).join('')}</ul>` : '<p class="muted sm">Nenhuma contribuição registrada ainda.</p>'}</div>
      <div class="det-a">${J.btn('Contribuir', 'aporte', { cls: 'sm', ic: 'plus', attrs: `data-id="${g.id}"` })}${J.btn('Editar', 'editmeta', { cls: 'sm ghost', ic: 'edit', attrs: `data-id="${g.id}"` })}${J.btn('Excluir', 'delmeta', { cls: 'sm danger', ic: 'trash', attrs: `data-id="${g.id}"` })}</div>`, 'det');
  };
  J.digitou.metasim = (el) => { const g = J.porId(J.dados.metas, J.ui.modal.id); J.ui.modal.sim = J.parse(el.value); document.getElementById('metasim-r').innerHTML = J.projTexto(g, J.ui.modal.sim); };
  /* salva a meta; se acabou de ser batida, comemora */
  const metaMudou = (g, antes, msg, snap) => { const festa = J.conferirMeta(g, antes); J.ui.modal = festa ? { nome: 'conquista', id: g.id } : null; J.mudou(festa ? '' : msg, snap); if (festa) { J.fecharToast(); J.confete(); } return false; };
  J.modais.conquista = (md) => { const g = J.porId(J.dados.metas, md.id); return g ? J.painelConquista(g) : ''; };
  J.envios.meta = (g, fd, f) => {
    const D = J.dados, md = J.ui.modal, nome = g('nome').slice(0, 80), alvo = J.parse(g('alvo')), guardado = Math.max(0, J.parse(g('guardado'))), e = {}; if (!nome) e.nome = 'Dê um nome à meta.'; if (!(alvo > 0)) e.alvo = 'Informe um valor maior que zero.'; if (J.erroForm(f, e)) return false;
    const snap = J.foto(), prazo = /^\d{4}-\d{2}$/.test(g('prazo')) ? g('prazo') : '', x = md.id ? J.porId(D.metas, md.id) : { id: J.novoId(), guardado: 0, aportes: [] }, antes = md.id ? JSON.parse(JSON.stringify(x)) : null, ga = x.guardado;
    /* mudar o valor guardado pela edição entra no histórico como ajuste, para a soma sempre bater */
    if (md.id && guardado !== x.guardado) (x.aportes = x.aportes || []).push({ data: J.HOJE, valor: J.r2(guardado - x.guardado) });
    Object.assign(x, { nome, alvo, guardado, prazo, desc: g('desc').slice(0, 300) }); if (!md.id) D.metas.push(x); J.registrar(md.id ? 'editou' : 'criou', 'metas', x, antes); return metaMudou(x, md.id ? ga : guardado, md.id ? 'Meta salva.' : 'Meta criada.', snap);
  };
  J.envios.aporte = (g, fd, f) => {
    const m = J.porId(J.dados.metas, J.ui.modal.id), v = J.r2(Math.abs(J.parse(g('valor'))) * (J.ui.modal.sinal === '-1' ? -1 : 1)); if (!m) return; if (!v) { J.erroForm(f, { valor: 'Informe um valor.' }); return false; } if (m.guardado + v < 0) { J.erroForm(f, { valor: `Você tem ${J.fmtReal(m.guardado)} nesta meta.` }); return false; }
    const snap = J.foto(), antes = m.guardado; m.guardado = J.r2(m.guardado + v); (m.aportes = m.aportes || []).push({ data: /^\d{4}-\d{2}-\d{2}$/.test(g('data')) && g('data') <= J.HOJE ? g('data') : J.HOJE, valor: v }); J.registrar(v > 0 ? 'contribuiu' : 'retirou', 'metas', { nome: m.nome, valor: Math.abs(v) }); return metaMudou(m, antes, v > 0 ? 'Contribuição registrada.' : 'Retirada registrada.', snap);
  };
  Object.assign(J.acoes, {
    novameta: () => { J.ui.modal = { nome: 'meta' }; }, editmeta: (b, id) => { J.ui.modal = { nome: 'meta', id }; }, aporte: (b, id) => { J.ui.modal = { nome: 'aporte', id }; }, metadet: (b, id) => { J.ui.modal = { nome: 'metadet', id }; },
    apordel: (b, id) => { const g = J.porId(J.dados.metas, id), snap = J.foto(), a = g.aportes.splice(+b.getAttribute('data-i'), 1)[0]; g.guardado = J.r2(Math.max(0, g.guardado - a.valor)); J.conferirMeta(g, g.guardado); J.mudou('Contribuição excluída.', snap); return false; },
    delmeta: (b, id) => { const g = J.porId(J.dados.metas, id); J.confirmar(`Excluir a meta "${g.nome}"?`, 'O histórico de contribuições dela sai junto. Dá para restaurar pelo Histórico de alterações.', 'Excluir', true).then((ok) => { if (!ok) return; const snap = J.foto(); J.excluir('metas', id); J.ui.modal = null; J.mudou('Meta excluída.', snap); }); return false; },
    resmeses: (b) => { J.dados.config.reservaMeses = +b.getAttribute('data-v'); J.salvar(); },
    rescriar: () => { const D = J.dados, r = J.reserva(), snap = J.foto(); if (r.meta) { const antes = r.meta.guardado; r.meta.alvo = r.alvo; J.conferirMeta(r.meta, antes); J.mudou('Alvo da reserva atualizado.', snap); } else { D.metas.push({ id: J.novoId(), nome: 'Reserva de emergência', alvo: r.alvo, guardado: 0, prazo: '', aportes: [] }); J.mudou('Meta da reserva criada.', snap); } return false; }
  });
  J.digitou.sim = (el) => { const fd = new FormData(el.form); J.ui.sim = { aporte: fd.get('aporte'), anos: fd.get('anos'), perfil: fd.get('perfil') }; document.getElementById('sim-r').innerHTML = J.simResultado(); };

  J.views.metas = () => {
    const D = J.dados, k = J.doMes(J.MES_ATUAL), s = J.ui.sim;
    const metas = D.metas.length ? `<div class="grid g3">${D.metas.map((g) => {
      const p = J.planoMeta(g), r = J.ritmoMeta(g), pj = !p.atingida && r > 0 ? J.projecaoMeta(g, r) : null;
      const situ = p.atingida ? `<div class="meta-ok">${J.selo(34)}<div><b>Meta batida!</b><small>${g.conquistadaEm ? `Conquistada em ${J.dia(g.conquistadaEm)}/${g.conquistadaEm.slice(0, 4)}` : 'Conquista registrada'}</small></div></div>`
        : p.vencida ? `<div class="meta-mes aviso"><span>O prazo (${J.nomeMes(g.prazo).toLowerCase()}) passou</span><button type="button" class="link" data-act="editmeta" data-id="${g.id}">Definir nova data</button></div>`
          : p.porMes ? `<div class="meta-mes"><span>Guardar por mês até ${J.nomeMes(g.prazo).toLowerCase()}</span><b class="num">${J.fmt(p.porMes)}</b></div>` : `<div class="meta-mes"><span>Sem prazo definido</span><button type="button" class="link" data-act="editmeta" data-id="${g.id}">Definir</button></div>`;
      return `<article class="card goal${p.atingida ? ' batida' : ''}"><button type="button" class="goal-b" data-act="metadet" data-id="${g.id}"><span class="card-h"><b class="goal-n">${J.svg('target', 18)} ${J.esc(g.nome)}</b>${J.svg('next', 16)}</span>${g.desc ? `<span class="muted sm">${J.esc(g.desc)}</span>` : ''}
        <span class="mini-row"><b class="num goal-v">${J.fmt(g.guardado)}</b><span class="muted">de ${J.fmt(g.alvo)}</span></span>${J.progresso(p.fr, p.atingida ? 'var(--pos)' : 'var(--gold)')}
        <small class="muted">${J.pct(p.fr * 100)}${p.atingida ? ' do alvo' : ` · faltam ${J.fmt(p.falta)}${p.meses ? ` · ${J.plural(p.meses, 'mês', 'meses')}` : ''}`}</small></button>${situ}
        ${pj ? `<small class="muted">No seu ritmo: ${J.nomeMes(pj.m).toLowerCase()} ${J.est()}</small>` : ''}${p.atingida ? '' : J.btn('Contribuir', 'aporte', { cls: 'sm ghost', ic: 'plus', attrs: `data-id="${g.id}"` })}</article>`;
    }).join('')}</div>` : J.secao('Suas metas', J.vazioBox('Nenhuma meta ainda. Comece por uma reserva de emergência ou um sonho com data.', J.btn('Criar a primeira meta', 'novameta', { cls: 'sm', ic: 'plus' }), 'target'));
    const sim = `<form class="form" data-form="sim" autocomplete="off">
        ${J.campo('Aporte mensal (R$)', `<input name="aporte" data-input="sim" inputmode="numeric" data-money value="${J.fmtNum(J.parse(s.aporte))}">`)}
        ${J.campo('Prazo', `<select name="anos" data-input="sim">${J.opts([['1', '1 ano'], ['3', '3 anos'], ['5', '5 anos'], ['10', '10 anos'], ['20', '20 anos']].map((o) => ({ id: o[0], nome: o[1] })), s.anos)}</select>`)}
        ${J.campo('Perfil', `<select name="perfil" data-input="sim">${J.opts(Object.keys(PERFIS).map((p) => ({ id: p, nome: `${PERFIS[p].nome} · ${Math.round(PERFIS[p].taxa * 100)}% a.a.` })), s.perfil)}</select>`)}
      </form><div id="sim-r">${J.simResultado()}</div>
      <p class="muted sm"><em class="est">simulação</em> Taxas ilustrativas e fixas, antes de impostos. Não é recomendação de investimento.</p>`;
    const opcoes = `<div class="grid g3">${OPCOES.map((o) => `<article class="opt"><span class="cat-tag">${o.tipo}</span><h3>${o.nome}</h3><p>${o.desc}</p><div class="opt-m"><span>Risco <b>${o.risco}</b></span><span>Liquidez <b>${o.liq}</b></span></div></article>`).join('')}</div>`;
    const r = J.reserva();
    const segM = J.seg('Meses de reserva', [3, 6, 12].map((n) => [n, `${n} meses`]), r.meses, 'resmeses');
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
    return `<div class="rel-h"><span class="muted">${D.metas.length ? 'Toque em uma meta para ver histórico, projeção e simulação.' : ''}</span>${J.btn('Nova meta', 'novameta', { ic: 'plus' })}</div>${plano}${metas}${reserva}
      ${J.secao('Simulador de investimento', sim, k.saldo > 0 ? `<span class="muted sm">Sobra de ${J.mesNome(k.m).toLowerCase()}: ${J.fmt(k.saldo)}</span>` : '')}
      ${J.secao('Tipos de investimento, para conhecer', opcoes)}`;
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

  J.acoes.fluxodias = (b) => { J.ui.fluxoDias = +b.getAttribute('data-v'); };
  J.views.fluxo = () => {
    const dias = J.ui.fluxoDias || 30, f = J.fluxoProjetado(dias);
    const seg = J.seg('Horizonte', [30, 60, 90].map((n) => [n, `${n} dias`]), dias, 'fluxodias');
    const partida = f.temContas ? `saldo das suas contas hoje, mais o que entrou e saiu neste mês fora delas` : `só o que entrou e saiu em ${J.mesNome(J.MES_ATUAL).toLowerCase()} até hoje`;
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
