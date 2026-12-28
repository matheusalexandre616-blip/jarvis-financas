/* Jarvis Finanças · Contas bancárias, Cartões, Parcelamentos e Dívidas */
'use strict';
(function (J) {
  J.views = J.views || {};
  const del = (k, id, rot) => `<button class="icon-btn sm" data-act="del" data-k="${k}" data-id="${id}" aria-label="Excluir ${J.esc(rot)}" title="Excluir">${J.svg('trash', 16)}</button>`;

  /* Resumo do mês agrupado pelo campo conta/banco (igual ao resumo da planilha) */
  J.resumoPorConta = (k) => {
    const mapa = {};
    const pega = (n) => (mapa[n] = mapa[n] || { nome: n, ent: 0, sai: 0, pend: 0 });
    k.rec.forEach((r) => { pega(r.pag || 'Sem conta').ent += r.recebido; });
    k.desp.forEach((d) => { const o = pega(d.pag || 'Sem conta'); o.sai += d.valor; if (!d.pago) o.pend += d.valor; });
    return Object.keys(mapa).map((n) => mapa[n]).map((o) => Object.assign(o, { ent: J.r2(o.ent), sai: J.r2(o.sai), pend: J.r2(o.pend), saldo: J.r2(o.ent - o.sai) })).sort((a, b) => b.sai + b.ent - (a.sai + a.ent));
  };

  /* ---- Contas bancárias ---- */
  J.views.contas = () => {
    const m = J.ui.mes, k = J.doMes(m), D = J.dados;
    const form = `<form class="form" data-form="conta" autocomplete="off">
      ${J.campo('Nome da conta', J.inp('nome', 'required placeholder="Ex.: Nubank, Santander"'))}
      ${J.campo('Saldo no início (R$)', J.money('saldoInicial') + '<small>Quanto havia na conta no mês abaixo</small>')}
      ${J.campo('A partir de', `<input name="desde" type="month" value="${m}">`)}
      <div class="m-act"><button class="btn" type="submit">${J.svg('plus', 16, 2.2)} Adicionar conta</button></div></form>`;
    const lista = D.contas.length ? `<div class="grid g3">${D.contas.map((c) => {
      const s = J.saldoConta(c, m), ent = J.somaRec(k.rec.filter((r) => r.pag === c.nome)), sai = J.soma(k.desp.filter((d) => d.pag === c.nome && d.pago));
      return `<article class="card acct"><header class="card-h"><h2>${J.svg('bank', 18)} ${J.esc(c.nome)}</h2>${del('contas', c.id, c.nome)}</header>
        <span class="lbl">Saldo em ${J.nomeMes(m).toLowerCase()}</span><div class="kpi-v num ${s >= 0 ? '' : 'neg'}">${J.fmt(s)}</div>
        <div class="mini-row sm"><span>Entrou no mês</span><b class="num v-in">${J.fmt(ent)}</b></div>
        <div class="mini-row sm"><span>Saiu (pago) no mês</span><b class="num v-out">${J.fmt(sai)}</b></div>
        <small class="muted">Saldo inicial ${J.fmt(c.saldoInicial)} em ${J.nomeMes(c.desde).toLowerCase()}</small></article>`;
    }).join('')}</div>` : '';
    const resumo = J.resumoPorConta(k);
    const tabela = resumo.length ? `<div class="tbl"><table class="t-sum"><thead><tr><th>Conta / banco</th><th class="r">Entradas</th><th class="r">Saídas</th><th class="r">Pendente</th><th class="r">Resultado</th></tr></thead><tbody>${resumo.map((o) => `<tr><td data-l="Conta"><b>${J.esc(o.nome)}</b></td><td data-l="Entradas" class="r num v-in">${J.fmt(o.ent)}</td><td data-l="Saídas" class="r num v-out">${J.fmt(o.sai)}</td><td data-l="Pendente" class="r num">${J.fmt(o.pend)}</td><td data-l="Resultado" class="r num ${o.saldo >= 0 ? 'v-in' : 'v-out'}">${J.fmt(o.saldo)}</td></tr>`).join('')}</tbody></table></div>` : J.vazioBox('Sem movimentações neste mês.');
    return `${D.contas.length ? `<div class="grid g2">${J.kpi('Saldo total das contas', J.fmt(J.saldoTotal(m)), `${D.contas.length} ${D.contas.length === 1 ? 'conta cadastrada' : 'contas cadastradas'}`, 'wallet', 'pos')}${J.kpi('Resultado do mês', J.fmt(k.saldo), 'recebido − despesas do mês', 'trend', k.saldo >= 0 ? 'pos' : 'neg')}</div>` : ''}
      ${lista}
      ${J.secao('Cadastrar conta', `<p class="muted sm">O saldo de cada conta é calculado assim: saldo inicial + receitas recebidas nela − despesas pagas por ela.</p>${form}`)}
      ${J.secao('Resumo do mês por conta / banco', tabela)}`;
  };

  /* ---- Cartões de crédito ---- */
  J.views.cartoes = () => {
    const m = J.ui.mes, D = J.dados;
    const form = `<form class="form" data-form="cartao" autocomplete="off">
      ${J.campo('Nome do cartão', J.inp('nome', 'required placeholder="Ex.: Nubank, Itaú Visa"'))}
      ${J.campo('Limite (R$)', J.money('limite'))}
      ${J.campo('Dia do fechamento', '<input name="fechamento" type="number" min="1" max="31" value="3">')}
      ${J.campo('Dia do vencimento', '<input name="vencimento" type="number" min="1" max="31" value="10">')}
      <div class="m-act"><button class="btn" type="submit">${J.svg('plus', 16, 2.2)} Adicionar cartão</button></div></form>`;
    const cards = D.cartoes.map((c) => {
      const f = J.fatura(c, m), n = J.diasAte(f.venc), lo = J.limiteOcupado(c);
      return `<section class="card cc"><div class="cc-face"><div><span class="lbl">Fatura de ${J.mesNome(m).toLowerCase()}</span><b class="num">${J.fmt(f.total)}</b></div><span class="cc-n">${J.svg('card', 22)} ${J.esc(c.nome)}</span></div>
        <div class="cc-info"><span>Vence ${J.dia(f.venc)}${!f.paga && f.total && n >= 0 ? ` · em ${n}d` : ''}</span><span>Fecha dia ${c.fechamento}</span>${c.limite ? `<span>Limite ${J.fmt(c.limite)}</span>` : ''}${f.itens.length ? (f.paga ? J.pill('Paga', 'ok') : n < 0 ? J.pill('Vencida', 'erro') : J.pill('Em aberto', 'aviso')) : ''}</div>
        ${c.limite ? `${J.progresso(f.uso, f.uso > 0.8 ? 'var(--neg)' : 'var(--gold)')}<small class="muted">${J.pct(f.uso * 100)} do limite usado neste mês · ${J.fmt(Math.max(0, c.limite - f.total))} livres</small>${lo.futuras ? `<small class="muted">Com as parcelas que ainda vão vencer, o limite tomado hoje é de cerca de ${J.fmt(lo.total)} (${J.pct(lo.total / c.limite * 100)}).</small>` : ''}` : ''}
        ${f.itens.length ? `<ul class="bills">${f.itens.map((d) => `<li>${J.btnPago(d)}<div><b>${J.esc(d.desc)}</b><small>${d.parcela ? `Parcela ${d.i}/${d.n}` : d.fixa ? 'Fixa' : J.dia(d.data)} · ${(J.CAT[d.cat] || J.CAT.outros).nome}</small></div><b class="num">${J.fmt(d.valor)}</b></li>`).join('')}</ul>` : `<p class="muted sm">Nada lançado neste cartão em ${J.mesNome(m).toLowerCase()}. Para entrar na fatura, escolha "${J.esc(c.nome)}" como conta ao lançar.</p>`}
        <div class="m-act">${f.itens.length && !f.paga ? `<button class="btn sm" data-act="pagarfat" data-id="${c.id}">${J.svg('check', 16, 2.2)} Marcar fatura como paga</button>` : ''}${del('cartoes', c.id, c.nome)}</div></section>`;
    }).join('');
    /* faturas previstas: este mês e os próximos 5 */
    const fp = J.faturasPrevistas(m, 6);
    while (fp.meses.length > 1 && !fp.totais[fp.meses.length - 1]) { fp.meses.pop(); fp.totais.pop(); }
    const previstas = fp.linhas.length && fp.totais.some((v) => v > 0) ? J.secao('Faturas previstas <em class="est">estimativa</em>', `<div class="tbl"><table class="t-prev"><thead><tr><th>Mês</th>${fp.linhas.map((l) => `<th class="r">${J.esc(l.nome)}</th>`).join('')}${fp.linhas.length > 1 ? '<th class="r">Total</th>' : ''}</tr></thead><tbody>${fp.meses.map((x, i) => `<tr${i === 0 ? ' class="cur"' : ''}><td>${J.nomeMes(x)}</td>${fp.linhas.map((l) => `<td class="r num">${J.fmt(l.valores[i])}</td>`).join('')}${fp.linhas.length > 1 ? `<td class="r num"><b>${J.fmt(fp.totais[i])}</b></td>` : ''}</tr>`).join('')}</tbody></table></div><p class="muted sm">Soma do que já está lançado em cada mês: parcelas, gastos fixos no cartão e compras. Novas compras aumentam a fatura.</p>`, '<button class="link" data-act="tab" data-tab="parcelamentos">Parcelamentos</button>') : '';
    return `${D.cartoes.length ? `<div class="grid g2">${cards}</div>` : J.secao('Seus cartões', J.vazioBox('Nenhum cartão cadastrado ainda. Cadastre abaixo e use o nome dele como conta ao lançar compras e parcelas.'))}
      ${previstas}
      ${J.secao('Cadastrar cartão', form)}`;
  };

  /* ---- Parcelamentos ---- */
  J.views.parcelamentos = () => {
    const m = J.ui.mes, k = J.doMes(m), D = J.dados;
    const linhas = D.parcelas.map((p) => {
      const i = J.mesesEntre(p.inicio, m) + 1, vp = J.r2(p.total / p.n), fim = J.addMeses(p.inicio, p.n - 1);
      const status = i < 1 ? 'futura' : i > p.n ? 'quitada' : 'ativa', rest = status === 'quitada' ? 0 : J.r2(vp * (p.n - Math.max(i, 1) + 1));
      return { p, i, vp, fim, status, rest };
    }).sort((a, b) => (a.status === 'quitada') - (b.status === 'quitada') || (a.fim < b.fim ? -1 : 1));
    const ativas = linhas.filter((l) => l.status !== 'quitada');
    const tabela = linhas.length ? `<div class="tbl"><table class="t-sum"><thead><tr><th>Compra</th><th>Conta / cartão</th><th class="r">Parcela</th><th>Andamento</th><th class="r">Falta pagar</th><th>Termina</th><th class="r"><span class="sr">Ações</span></th></tr></thead><tbody>${linhas.map((l) => `<tr class="${l.status === 'quitada' ? 'done' : ''}">
      <td data-l="Compra"><b>${J.esc(l.p.desc)}</b><small class="muted"> · ${J.fmt(l.p.total)} em ${l.p.n}x</small></td><td data-l="Conta">${J.esc(l.p.pag || '')}</td>
      <td data-l="Parcela" class="r num">${J.fmt(l.vp)}</td>
      <td data-l="Andamento"><div class="prog-l">${J.progresso(l.status === 'quitada' ? 1 : l.status === 'futura' ? 0 : (l.i - 1) / l.p.n, 'var(--gold)')}<span>${l.status === 'futura' ? 'começa ' + J.curtoMes(l.p.inicio).toLowerCase() : l.status === 'quitada' ? 'quitada' : `${l.i}/${l.p.n}`}</span></div></td>
      <td data-l="Falta pagar" class="r num">${J.fmt(l.rest)}</td><td data-l="Termina">${J.nomeMes(l.fim)}</td>
      <td class="r acts">${del('parcelas', l.p.id, l.p.desc)}</td></tr>`).join('')}</tbody></table></div>` : J.vazioBox('Nenhuma compra parcelada.');
    const cs = J.compromissos(m, 7), fins = [].concat(...cs.map((c) => c.terminam.map((p) => ({ p, m: c.m })))).slice(0, 4), pico = cs.slice().sort((a, b) => b.fr - a.fr)[0];
    const comp = cs.some((c) => c.total > 0) ? J.secao('Comprometido mês a mês', J.colunasCompromisso(cs) + `<ul class="bills">${cs.filter((c) => c.total > 0).map((c) => `<li><div><b>${J.nomeMes(c.m)}</b><small>${c.renda ? `${J.pct(c.fr * 100)} da renda prevista (${J.fmt(c.renda)})` : 'sem renda prevista lançada'}</small></div><b class="num">${J.fmt(c.total)}</b></li>`).join('')}</ul>` +
      (fins.length ? `<p class="muted sm">Alívio à vista: ${fins.map((x) => `${J.esc(x.p.desc)} termina em ${J.nomeMes(x.m).toLowerCase()} (${J.fmt(x.p.valor)} a menos por mês)`).join('; ')}.</p>` : '') + (pico.fr > 0.3 ? `<p class="v-out sm">Em ${J.nomeMes(pico.m).toLowerCase()}, parcelas e cartão passam de 30% da renda prevista.</p>` : ''), '<em class="est">estimativa</em>') : '';
    return `<div class="grid g3">
        ${J.kpi('Parcelas neste mês', J.fmt(k.totParc), `${k.parc.length} parcelas em ${J.mesNome(m).toLowerCase()}`, 'layers', 'neg')}
        ${J.kpi('Falta pagar (inclui este mês)', J.fmt(J.r2(ativas.reduce((a, l) => a + l.rest, 0))), `${ativas.length} compras em aberto`, 'clock', 'gold')}
        ${J.kpi('Comprometido nos próximos meses', J.fmt(J.comprometimentoFuturo(m)), 'parcelas depois deste mês', 'calendar', '')}
      </div>
      ${comp}
      ${J.secao('Compras parceladas', tabela, `<button class="btn sm" data-act="novo" data-tipo="parcelado">${J.svg('plus', 16, 2.2)} Nova compra parcelada</button>`)}`;
  };

  /* ---- Dívidas (contas atrasadas, com juros) ---- */
  J.views.dividas = () => {
    const D = J.dados, abertas = D.atrasadas.filter((a) => !a.pago);
    const total = J.r2(abertas.reduce((a, x) => a + x.valor + x.juros, 0)), juros = J.r2(abertas.reduce((a, x) => a + x.juros, 0));
    const form = `<form class="form" data-form="divida" autocomplete="off">
      ${J.campo('Descrição', J.inp('desc', 'required placeholder="Ex.: Fatura atrasada, multa"'), 'full')}
      ${J.campo('Vencimento original', `<input name="venc" type="date" value="${J.HOJE}">`)}
      ${J.campo('Valor (R$)', J.money('valor', null, true))}
      ${J.campo('Juros e multa (R$)', J.money('juros'))}
      ${J.campo('Juros ao mês (%)', '<input name="taxa" inputmode="decimal" placeholder="Ex.: 12,5">')}
      ${J.campo('Pagamento mínimo (R$)', J.money('minimo'))}
      <p class="muted sm full">Taxa e mínimo são opcionais, mas sem a taxa o simulador não sabe qual dívida cresce mais rápido.</p>
      <div class="m-act"><button class="btn" type="submit">${J.svg('plus', 16, 2.2)} Adicionar dívida</button></div></form>`;
    const lista = D.atrasadas.length ? `<ul class="bills">${D.atrasadas.slice().sort((a, b) => a.pago - b.pago || (a.venc < b.venc ? -1 : 1)).map((a) => `<li class="${a.pago ? 'done' : ''}"><button class="check${a.pago ? ' on' : ''}" data-act="pago" data-kind="atr" data-id="${a.id}" aria-pressed="${a.pago}" aria-label="${a.pago ? 'Marcar como em aberto' : 'Marcar como quitada'}: ${J.esc(a.desc)}">${a.pago ? J.svg('check', 16, 2.6) : ''}</button>
      <div><b>${J.esc(a.desc)}</b><small>${a.venc ? 'venceu ' + J.dia(a.venc) + '/' + a.venc.slice(0, 4) : 'sem data'} · ${J.fmt(a.valor)} + ${J.fmt(a.juros)} de juros${a.taxa ? ` · ${J.pct(a.taxa)} a.m.` : ' · sem taxa'}${a.minimo ? ` · mín. ${J.fmt(a.minimo)}` : ''}</small></div>
      ${a.pago ? J.pill('Quitada', 'ok') : J.pill('Em aberto', 'erro')}<b class="num">${J.fmt(a.valor + a.juros)}</b><span class="acts"><button class="icon-btn sm" data-act="editdiv" data-id="${a.id}" aria-label="Editar taxa e mínimo de ${J.esc(a.desc)}">${J.svg('edit', 16)}</button>${del('atrasadas', a.id, a.desc)}</span></li>`).join('')}</ul>` : J.vazioBox('Nenhuma dívida registrada.');
    return `<div class="grid g3">
        ${J.kpi('Total em aberto', J.fmt(total), `${abertas.length} ${abertas.length === 1 ? 'dívida' : 'dívidas'}`, 'alert', 'neg')}
        ${J.kpi('Só de juros e multa', J.fmt(juros), total ? `${J.pct(juros / total * 100)} do total` : 'nada em aberto', 'trend', 'gold')}
        ${J.kpi('Quitadas', `${D.atrasadas.length - abertas.length}`, 'marcadas como pagas', 'check', 'pos')}
      </div>
      <div class="grid g2 g-side">${J.secao('Suas dívidas', lista)}${J.secao('Registrar dívida', form)}</div>
      ${abertas.length ? J.secao('Simulador de quitação <em class="est">simulação</em>', J.simDividasForm(abertas) + `<div id="simdiv-r">${J.simDividasResultado()}</div>`) : ''}`;
  };

  /* Avalanche (maior juros primeiro) x bola de neve (menor dívida primeiro) */
  J.ui.divPgto = J.ui.divPgto || '';
  J.simDividasForm = (abertas) => {
    const mins = J.r2(abertas.reduce((a, d) => a + (+d.minimo || 0), 0));
    return `<form class="form" data-form="simdiv" autocomplete="off">${J.campo('Quanto você consegue pagar por mês, somando todas as dívidas (R$)', `<input name="pgto" inputmode="numeric" data-money placeholder="0,00" value="${J.ui.divPgto ? J.fmtNum(J.parse(J.ui.divPgto)) : ''}">`, 'full')}
      ${mins ? `<p class="muted sm full">Soma dos pagamentos mínimos: ${J.fmt(mins)}.</p>` : ''}</form>`;
  };
  J.simDividasResultado = () => {
    const abertas = J.dados.atrasadas.filter((a) => !a.pago), pgto = J.parse(J.ui.divPgto);
    if (!pgto) return '<p class="muted">Informe quanto dá para pagar por mês para comparar as duas estratégias.</p>';
    const av = J.simularDividas(abertas, pgto, 'avalanche'), bn = J.simularDividas(abertas, pgto, 'bola');
    if (!av.ok) return `<div class="fx-alert erro">${J.svg('alert', 20)}<div><b>Com ${J.fmt(pgto)} por mês as dívidas não terminam</b><p>${av.motivo === 'pagamento' ? 'O valor não cobre os pagamentos mínimos.' : 'Os juros crescem mais rápido do que o pagamento. Aumente o valor mensal ou negocie as taxas.'}</p></div></div>`;
    const anos = (m) => (m < 12 ? `${m} ${m === 1 ? 'mês' : 'meses'}` : `${Math.floor(m / 12)} ${m < 24 ? 'ano' : 'anos'}${m % 12 ? ` e ${m % 12} ${m % 12 === 1 ? 'mês' : 'meses'}` : ''}`);
    const card = (r, nome, desc, melhor) => `<div class="box${melhor ? ' hl' : ''}"><span class="lbl">${nome}${melhor ? ' ' + J.pill('menos juros', 'ok') : ''}</span><p class="muted sm">${desc}</p>
      <div class="mini-row"><span>Quitação</span><b>${anos(r.meses)}</b></div><div class="mini-row"><span>Juros pagos</span><b class="num v-out">${J.fmt(r.juros)}</b></div><div class="mini-row"><span>Total pago</span><b class="num">${J.fmt(r.pago)}</b></div>
      <ol class="passos">${r.ordem.map((d) => `<li>${J.esc(d.desc)} <span class="muted">· quitada no mês ${d.quitadaEm}</span></li>`).join('')}</ol></div>`;
    const eco = J.r2(bn.juros - av.juros), semTaxa = abertas.filter((d) => !d.taxa).length;
    return `<div class="grid g2">${card(av, 'Avalanche', 'Paga primeiro a dívida com maior juros ao mês.', eco > 0)}${card(bn, 'Bola de neve', 'Paga primeiro a menor dívida, para ganhar ritmo.', eco < 0)}</div>
      <p class="muted sm">${eco > 0 ? `A avalanche economiza ${J.fmt(eco)} em juros.` : eco < 0 ? `A bola de neve sai ${J.fmt(-eco)} mais barata neste caso.` : 'As duas estratégias custam o mesmo neste caso.'} ${semTaxa ? `${semTaxa} ${semTaxa === 1 ? 'dívida está' : 'dívidas estão'} sem taxa informada e ${semTaxa === 1 ? 'entra' : 'entram'} como 0% ao mês. ` : ''}Simulação com taxas fixas; não inclui novas multas.</p>`;
  };
})(window.J);
