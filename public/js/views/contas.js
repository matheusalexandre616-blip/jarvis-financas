/* Jarvis Finance · Contas bancárias, Cartões, Parcelamentos e Dívidas */
'use strict';
(function (J) {
  const u = J.ui;

  /* Resumo do mês agrupado pelo campo conta/banco (igual ao resumo da planilha) */
  J.resumoPorConta = (k) => {
    const mapa = {};
    const pega = (n) => (mapa[n] = mapa[n] || { nome: n, ent: 0, sai: 0, pend: 0 });
    k.rec.forEach((r) => { pega(r.pag || 'Sem conta').ent += r.recebido; });
    k.desp.forEach((d) => { const o = pega(d.pag || 'Sem conta'); o.sai += d.valor; if (!d.pago) o.pend += d.valor; });
    return Object.keys(mapa).map((n) => mapa[n]).map((o) => Object.assign(o, { ent: J.r2(o.ent), sai: J.r2(o.sai), pend: J.r2(o.pend), saldo: J.r2(o.ent - o.sai) })).sort((a, b) => b.sai + b.ent - (a.sai + a.ent));
  };

  /* ---- Contas ---- */
  J.modais.conta = (md) => {
    const c = md.id ? J.porId(J.dados.contas, md.id) : null; if (md.id && !c) return '';
    return J.janela(c ? 'Editar conta' : 'Nova conta', `<form class="form" data-form="conta" autocomplete="off" novalidate>${J.campo('Nome da conta', J.inp('nome', `required maxlength="60" placeholder="Ex.: Nubank, Santander, carteira" value="${J.esc(c ? c.nome : '')}"`), 'full')}
      ${J.campo('Saldo inicial (R$)', J.money('saldoInicial', c ? c.saldoInicial : null).replace('inputmode="numeric"', 'inputmode="text"') + '<small>Quanto havia na conta no começo do mês ao lado. Pode ser negativo.</small>')}${J.campo('No começo de', `<input name="desde" type="month" required value="${c ? c.desde : J.MES_ATUAL}">`)}
      <div class="m-act"><button type="button" class="btn ghost" data-act="fechar">Cancelar</button><button class="btn" type="submit">Salvar</button></div></form>`);
  };
  const nomeLivre = (nome, id) => !J.dados.contas.concat(J.dados.cartoes).some((c) => c.id !== id && J.semAcento(c.nome) === J.semAcento(nome));
  J.envios.conta = (g, fd, f) => {
    const id = u.modal.id, D = J.dados, nome = g('nome').slice(0, 60), e = {}; if (!nome) e.nome = 'Dê um nome à conta.'; else if (!nomeLivre(nome, id)) e.nome = 'Já existe uma conta ou cartão com esse nome.'; if (J.erroForm(f, e)) return false;
    const snap = J.foto(), v = { nome, saldoInicial: J.parse(g('saldoInicial')), desde: /^\d{4}-\d{2}$/.test(g('desde')) ? g('desde') : J.MES_ATUAL };
    if (id) { const c = J.porId(D.contas, id), antes = Object.assign({}, c); J.renomearConta(c.nome, nome); Object.assign(c, v); J.registrar('editou', 'contas', c, antes); } else { const c = Object.assign({ id: J.novoId() }, v); D.contas.push(c); J.registrar('criou', 'contas', c); }
    u.modal = null; J.mudou(id ? 'Conta salva.' : 'Conta cadastrada.', snap); return false;
  };
  J.acoes.novaconta = () => { u.modal = { nome: 'conta' }; }; J.acoes.editconta = (b, id) => { u.modal = { nome: 'conta', id }; };
  J.acoes.del = (b, id) => {
    const k = b.getAttribute('data-k'), x = J.porId(J.dados[k] || [], id); if (!x) return false;
    const extra = { contas: 'Os lançamentos dela continuam no extrato.', cartoes: 'As compras dele continuam no extrato, mas deixam de formar fatura.', atrasadas: 'A dívida sai da lista e dos totais.' }[k] || '';
    J.confirmar(`Excluir "${x.nome || x.desc}"?`, extra + ' Dá para restaurar pelo Histórico de alterações.', 'Excluir', true).then((ok) => { if (!ok) return; const snap = J.foto(); J.excluir(k, id); u.modal = null; J.mudou('Excluído.', snap); }); return false;
  };

  J.views.contas = () => {
    const m = u.mes, k = J.doMes(m), D = J.dados, trs = D.transferencias.filter((t) => t.data.slice(0, 7) === m).map((t) => Object.assign({}, t, { origem: 'transf', pag: `${t.de} → ${t.para}` })).sort(J.porData);
    const lista = D.contas.length ? `<div class="grid g3">${D.contas.map((c) => {
      const s = J.saldoConta(c, m), mov = m >= c.desde ? J.movConta(c.nome, m) : 0;
      return `<article class="card acct"><header class="card-h"><h2>${J.svg('bank', 18)} ${J.esc(c.nome)}</h2><span class="acts">${J.icBtn('edit', `Editar ${c.nome}`, 'editconta', `data-id="${c.id}"`)}${J.icBtn('trash', `Excluir ${c.nome}`, 'del', `data-k="contas" data-id="${c.id}"`)}</span></header>
        <span class="lbl">${m === J.MES_ATUAL ? 'Saldo hoje' : `Saldo no fim de ${J.nomeMes(m).toLowerCase()}`}</span><div class="kpi-v num ${s >= 0 ? '' : 'neg'}">${J.fmt(s)}</div>
        <div class="mini-row sm"><span>Movimento do mês</span><b class="num ${mov >= 0 ? 'v-in' : 'v-out'}">${mov >= 0 ? '+' : '−'} ${J.fmt(Math.abs(mov))}</b></div>
        <small class="muted">Começou com ${J.fmt(c.saldoInicial)} em ${J.nomeMes(c.desde).toLowerCase()}</small><button type="button" class="link" data-act="ver" data-conta="${J.esc(c.nome)}">Ver extrato da conta</button></article>`;
    }).join('')}</div>` : J.secao('Suas contas', J.vazioBox('Cadastre onde o seu dinheiro fica (banco, carteira, vale) para ver o saldo de verdade e a projeção partir dele.', J.btn('Cadastrar conta', 'novaconta', { cls: 'sm', ic: 'plus' }), 'bank'));
    const resumo = J.resumoPorConta(k);
    const tabela = resumo.length ? `<div class="tbl"><table class="t-sum"><thead><tr><th>Conta ou cartão</th><th class="r">Entradas</th><th class="r">Saídas</th><th class="r">Pendente</th><th class="r">Resultado</th></tr></thead><tbody>${resumo.map((o) => `<tr><td data-l="Conta"><button type="button" class="link" data-act="ver" data-conta="${J.esc(o.nome)}">${J.esc(o.nome)}</button></td><td data-l="Entradas" class="r num v-in">${J.fmt(o.ent)}</td><td data-l="Saídas" class="r num v-out">${J.fmt(o.sai)}</td><td data-l="Pendente" class="r num">${J.fmt(o.pend)}</td><td data-l="Resultado" class="r num ${o.saldo >= 0 ? 'v-in' : 'v-out'}">${J.fmt(o.saldo)}</td></tr>`).join('')}</tbody></table></div>` : J.vazioBox('Sem movimentações neste mês.', '', 'list');
    return `${D.contas.length ? `<div class="rel-h"><div>${J.btn('Transferir entre contas', 'novo', { cls: 'ghost', ic: 'swap', attrs: 'data-tipo="transferencia"' })}</div>${J.btn('Nova conta', 'novaconta', { ic: 'plus' })}</div><div class="grid g2">${J.kpi('Saldo total das contas', J.fmt(J.saldoTotal(m)), J.plural(D.contas.length, 'conta cadastrada', 'contas cadastradas'), 'wallet', 'pos')}${J.kpi('Resultado do mês', J.fmt(k.saldo), 'recebido − despesas do mês', 'trend', k.saldo >= 0 ? 'pos' : 'neg')}</div>` : ''}
      ${lista}${trs.length ? J.secao('Transferências do mês', J.linhasMov(trs, { semDias: true })) : ''}
      ${J.secao('Movimento por conta ou cartão', tabela)}
      <p class="muted sm">Saldo = saldo inicial + recebido na conta − despesas pagas por ela − faturas pagas por ela ± transferências.</p>`;
  };

  /* ---- Cartões de crédito ---- */
  const TONS = ['Grafite', 'Esmeralda', 'Azul-noite', 'Vinho', 'Ametista', 'Bronze'], NOME_ST = { vazia: ['Sem lançamentos', 'neutro'], paga: ['Paga', 'ok'], vencida: ['Vencida', 'erro'], fechada: ['Fechada', 'aviso'], aberta: ['Aberta', 'neutro'], futura: ['Futura', 'neutro'] };
  J.stFatura = (f) => J.pill(...NOME_ST[f.status]);
  J.modais.cartao = (md) => {
    const c = md.id ? J.porId(J.dados.cartoes, md.id) : null; if (md.id && !c) return ''; const v = c || { fechamento: 3, vencimento: 10, tom: J.dados.cartoes.length % 6 };
    return J.janela(c ? 'Editar cartão' : 'Novo cartão', `<form class="form" data-form="cartao" autocomplete="off" novalidate>${J.campo('Nome do cartão', J.inp('nome', `required maxlength="60" placeholder="Ex.: Nubank Visa" value="${J.esc(v.nome || '')}"`))}${J.campo('Final (4 dígitos)', J.inp('final', `inputmode="numeric" maxlength="4" pattern="\\d{4}" placeholder="Opcional" value="${J.esc(v.final || '')}"`) + '<small>Só para você reconhecer. Nunca digite o número inteiro.</small>')}
      ${J.campo('Limite (R$)', J.money('limite', v.limite))}${J.campo('Cor', `<select name="tom">${J.opts(TONS.map((t, i) => [i, t]), v.tom || 0)}</select>`)}
      ${J.campo('Dia do fechamento', `<input name="fechamento" type="number" inputmode="numeric" min="1" max="31" required value="${v.fechamento}">`)}${J.campo('Dia do vencimento', `<input name="vencimento" type="number" inputmode="numeric" min="1" max="31" required value="${v.vencimento}">`)}
      <p class="muted sm full">Compra no dia do fechamento ou depois entra na fatura seguinte.</p><div class="m-act"><button type="button" class="btn ghost" data-act="fechar">Cancelar</button><button class="btn" type="submit">Salvar</button></div></form>`);
  };
  J.envios.cartao = (g, fd, f) => {
    const id = u.modal.id, D = J.dados, nome = g('nome').slice(0, 60), fe = parseInt(g('fechamento'), 10), ve = parseInt(g('vencimento'), 10), e = {}, dia = (n) => n >= 1 && n <= 31;
    if (!nome) e.nome = 'Dê um nome ao cartão.'; else if (!nomeLivre(nome, id)) e.nome = 'Já existe uma conta ou cartão com esse nome.'; if (!dia(fe)) e.fechamento = 'De 1 a 31.'; if (!dia(ve)) e.vencimento = 'De 1 a 31.'; if (g('final') && !/^\d{4}$/.test(g('final'))) e.final = 'São 4 números.'; if (J.erroForm(f, e)) return false;
    const snap = J.foto(), v = { nome, limite: Math.max(0, J.parse(g('limite'))), fechamento: fe, vencimento: ve, final: g('final'), tom: +g('tom') || 0 };
    if (id) { const c = J.porId(D.cartoes, id), antes = Object.assign({}, c); J.renomearConta(c.nome, nome); Object.assign(c, v); J.registrar('editou', 'cartoes', c, antes); } else { const c = Object.assign({ id: J.novoId() }, v); D.cartoes.push(c); J.registrar('criou', 'cartoes', c); }
    u.modal = null; J.mudou(id ? 'Cartão salvo.' : 'Cartão cadastrado.', snap); return false;
  };
  J.cartaoVisual = (c, grande) => {
    const l = J.limiteOcupado(c), uso = c.limite ? l.total / c.limite : 0;
    return `<div class="plast t${c.tom || 0}${grande ? ' g' : ''}"><div class="plast-t"><b>${J.esc(c.nome)}</b><svg width="30" height="22" viewBox="0 0 30 22" aria-hidden="true"><rect x=".5" y=".5" width="29" height="21" rx="4" fill="#E9D9A8" stroke="#B99B4E"/><path d="M0 8h10v6H0M30 8H20v6h10M10 3v16h10V3" fill="none" stroke="#B99B4E"/></svg></div><span class="plast-n">•••• •••• •••• ${J.esc(c.final || '••••')}</span>
      <div class="plast-b"><span><small>Disponível</small><b class="num">${c.limite ? J.fmt(l.livre) : '—'}</b></span><span><small>Limite</small><b class="num">${c.limite ? J.fmt(c.limite) : 'não informado'}</b></span></div>${c.limite ? `<div class="plast-p" role="img" aria-label="${J.pct(uso * 100)} do limite usado"><i style="width:${Math.min(100, uso * 100).toFixed(1)}%"></i></div>` : ''}</div>`;
  };
  Object.assign(J.acoes, {
    novocartao: () => { u.modal = { nome: 'cartao' }; }, editcartao: (b, id) => { u.modal = { nome: 'cartao', id }; }, selcartao: (b, id) => { u.cartao = id; },
    fatura: (b, id) => { u.cartao = id; u.mes = b.getAttribute('data-m') || u.mes; J.ir('cartoes'); return false; }, fatmes: (b) => { u.mes = b.getAttribute('data-m'); },
    reabrirfat: (b, id) => { const c = J.porId(J.dados.cartoes, id), m = b.getAttribute('data-m'); J.confirmar('Reabrir esta fatura?', 'Todos os lançamentos dela voltam a ficar pendentes e o pagamento registrado é desfeito.', 'Reabrir').then((ok) => { if (!ok) return; const snap = J.foto(); J.reabrirFatura(c, m); J.registrar('reabriu', 'cartoes', { nome: `Fatura ${c.nome} de ${J.nomeMes(m).toLowerCase()}` }); J.mudou('Fatura reaberta.', snap); }); return false; }
  });
  J.views.cartoes = () => {
    const m = u.mes, D = J.dados, soCredito = J.fatura({ nome: 'Cartão de crédito' }, m);
    if (!D.cartoes.length) return J.secao('Seus cartões', J.vazioBox('Cadastre seu cartão para acompanhar limite, fatura e parcelas.', J.btn('Cadastrar cartão', 'novocartao', { ic: 'plus' }), 'card')) + (soCredito.total ? J.secao('Lançado em "Cartão de crédito"', `<p class="muted sm">${J.fmt(soCredito.total)} em ${J.nomeMes(m).toLowerCase()} estão num cartão sem cadastro. Se cadastrar um cartão com outro nome, edite os lançamentos para trocar.</p>${J.linhasMov(soCredito.itens, { semDias: true })}`) : '');
    const c = J.porId(D.cartoes, u.cartao) || D.cartoes[0], f = J.fatura(c, m), n = J.diasAte(f.venc), l = J.limiteOcupado(c), at = `data-id="${c.id}" data-m="${m}"`;
    const abas = D.cartoes.length > 1 ? `<div class="plasts">${D.cartoes.map((x) => `<button type="button" class="${x.id === c.id ? 'on' : ''}" data-act="selcartao" data-id="${x.id}" aria-pressed="${x.id === c.id}" aria-label="Ver ${J.esc(x.nome)}">${J.cartaoVisual(x)}</button>`).join('')}</div>` : '';
    const hist = []; for (let i = -5; i <= 6; i++) { const x = J.fatura(c, J.addMeses(m, i)); if (x.total || i === 0) hist.push(x); }
    const max = Math.max(1, ...hist.map((x) => x.total)), cats = J.porCategoria(f.itens);
    const det = `<section class="card"><header class="card-h"><h2>Fatura de ${J.nomeMes(m).toLowerCase()}</h2>${J.stFatura(f)}</header>
      <div class="det-v num">${J.fmt(f.total)}</div><div class="cc-info"><span>Fecha ${J.dia(f.fecha)}</span><span>Vence ${J.dia(f.venc)}${!f.paga && f.total ? (n >= 0 ? ` · em ${J.plural(n, 'dia', 'dias')}` : ` · há ${J.plural(-n, 'dia', 'dias')}`) : ''}</span>${f.pagamento ? `<span>Paga em ${J.dia(f.pagamento.em)}${f.pagamento.conta ? ` pela conta ${J.esc(f.pagamento.conta)}` : ''}</span>` : ''}</div>
      ${f.itens.length ? `<div class="w-steps">${f.paga ? J.btn('Reabrir fatura', 'reabrirfat', { cls: 'sm ghost', ic: 'undo', attrs: at }) : J.btn('Pagar fatura', 'pagarfat', { cls: 'sm', ic: 'check', attrs: at })}${J.btn('Nova compra', 'novacompra', { cls: 'sm ghost', ic: 'plus', attrs: at })}</div>${J.linhasMov(f.itens.slice().sort(J.porData), { semDias: true })}` : J.vazioBox(`Nada nesta fatura. Escolha "${J.esc(c.nome)}" como conta ao lançar.`, J.btn('Lançar compra', 'novacompra', { cls: 'sm ghost', ic: 'plus', attrs: at }), 'card')}</section>`;
    const lado = `<div class="stack">${D.cartoes.length > 1 ? '' : J.cartaoVisual(c, true)}
      <section class="card"><header class="card-h"><h2>${J.esc(c.nome)}</h2><span class="acts">${J.icBtn('edit', `Editar ${c.nome}`, 'editcartao', `data-id="${c.id}"`)}${J.icBtn('trash', `Excluir ${c.nome}`, 'del', `data-k="cartoes" data-id="${c.id}"`)}</span></header>
        <div class="mini"><div class="mini-row"><span>Limite total</span><b class="num">${c.limite ? J.fmt(c.limite) : '—'}</b></div><div class="mini-row"><span>Em aberto nas faturas</span><b class="num">${J.fmt(l.aberto)}</b></div><div class="mini-row"><span>Parcelas futuras</span><b class="num">${J.fmt(l.futuras)}</b></div><div class="mini-row"><span>Disponível</span><b class="num v-in">${c.limite ? J.fmt(l.livre) : '—'}</b></div></div><small class="muted">Fecha todo dia ${c.fechamento}, vence todo dia ${c.vencimento}. Calculado só com o que você lançou.</small></section>
      ${cats.length ? J.secao('Por categoria', J.listaBarras(cats.map((r) => ({ nome: r.c.nome, v: r.total, pct: r.pct, cor: r.c.cor })))) : ''}</div>`;
    const hs = J.secao('Histórico e próximas faturas', `<ul class="fat-h">${hist.map((x) => `<li><button type="button" class="${x.m === m ? 'on' : ''}" data-act="fatmes" data-m="${x.m}" aria-pressed="${x.m === m}"><span class="fat-m">${J.curtoMes(x.m)} ${x.m.slice(2, 4)}</span><span class="fat-b"><i style="width:${(x.total / max * 100).toFixed(1)}%"></i></span><b class="num">${J.fmt(x.total)}</b>${J.stFatura(x)}</button></li>`).join('')}</ul><p class="muted sm">Faturas futuras somam o que já está lançado: parcelas, recorrentes no cartão e compras. Novas compras aumentam o valor.</p>`);
    const fp = J.faturasPrevistas(J.MES_ATUAL, 6), prev = fp.linhas.length > 1 && fp.totais.some((v) => v > 0) ? J.secao(`Previsão de todos os cartões ${J.est()}`, `<div class="tbl"><table class="t-prev"><thead><tr><th>Mês</th>${fp.linhas.map((x) => `<th class="r">${J.esc(x.nome)}</th>`).join('')}<th class="r">Total</th></tr></thead><tbody>${fp.meses.map((x, i) => `<tr><td>${J.curtoMes(x)} ${x.slice(2, 4)}</td>${fp.linhas.map((y) => `<td class="r num">${J.fmt(y.valores[i])}</td>`).join('')}<td class="r num"><b>${J.fmt(fp.totais[i])}</b></td></tr>`).join('')}</tbody></table></div>`) : '';
    return `<div class="rel-h"><span></span>${J.btn('Novo cartão', 'novocartao', { ic: 'plus' })}</div>${abas}<div class="grid g2 g-side">${det}${lado}</div>${hs}${prev}`;
  };
  J.acoes.novacompra = (b, id) => { const c = J.porId(J.dados.cartoes, id); u.modal = { nome: 'lanc', tipo: 'despesa', v: { data: J.HOJE, pag: c.nome, cat: 'compras', pago: false, dia: 10, cada: 1, kind: 'desp', n: 2, tipo: 'Salário', inicio: '' } }; };

  /* ---- Parcelamentos ---- */
  J.views.parcelamentos = () => {
    const m = u.mes, k = J.doMes(m), D = J.dados;
    const linhas = D.parcelas.map((p) => {
      const pos = J.mesesEntre(p.inicio, m) + 1, fimP = p.canceladaEm ? J.addMeses(p.canceladaEm, -1) : J.addMeses(p.inicio, p.n - 1), ult = J.mesesEntre(p.inicio, fimP) + 1;
      const status = pos < 1 ? 'futura' : pos > ult ? (p.canceladaEm ? 'cancelada' : 'quitada') : 'ativa', rest = status === 'quitada' || status === 'cancelada' ? 0 : J.r2(J.parcelasApos(p, m) + (J.indiceParcela(p, m) ? J.valorParcela(p, J.indiceParcela(p, m)) : 0));
      return { p, i: pos, fim: fimP, status, rest, ch: `p${p.id}:${status === 'futura' ? p.inicio : status === 'ativa' ? m : fimP}` };
    }).sort((a, b) => (a.status === 'quitada' || a.status === 'cancelada') - (b.status === 'quitada' || b.status === 'cancelada') || (a.fim < b.fim ? -1 : 1));
    const ativas = linhas.filter((l) => l.status === 'ativa' || l.status === 'futura');
    const tabela = linhas.length ? `<ul class="bills parcs">${linhas.map((l) => `<li class="${ativas.indexOf(l) < 0 ? 'done' : ''}"><button type="button" class="parc-b" data-act="detalhe" data-ch="${l.ch}"><span class="mini-row"><b>${J.esc(l.p.desc)}</b><b class="num">${J.fmt(J.valorParcela(l.p, Math.min(l.p.n, Math.max(1, l.i))))}</b></span>${J.progresso(l.status === 'quitada' ? 1 : l.status === 'futura' ? 0 : Math.min(l.i, l.p.n) / l.p.n, l.status === 'cancelada' ? 'var(--mut)' : 'var(--gold)')}
        <small>${{ futura: `começa em ${J.nomeMes(l.p.inicio).toLowerCase()}`, quitada: 'quitada', cancelada: `cancelada a partir de ${J.nomeMes(l.p.canceladaEm || m).toLowerCase()}`, ativa: `parcela ${l.i} de ${l.p.n}` }[l.status]} · ${J.fmt(l.p.total)} no total · ${J.esc(l.p.pag || '')}${l.rest ? ` · falta ${J.fmt(l.rest)}, termina em ${J.nomeMes(l.fim).toLowerCase()}` : ''}</small></button></li>`).join('')}</ul>` : J.vazioBox('Nenhuma compra parcelada.', '', 'layers');
    const cs = J.compromissos(m, 7), fins = [].concat(...cs.map((c) => c.terminam.map((p) => ({ p, m: c.m })))).slice(0, 4), pico = cs.slice().sort((a, b) => b.fr - a.fr)[0];
    const comp = cs.some((c) => c.total > 0) ? J.secao('Comprometido mês a mês', J.colunasCompromisso(cs) + `<ul class="bills">${cs.filter((c) => c.total > 0).map((c) => `<li><div><b>${J.nomeMes(c.m)}</b><small>${c.renda ? `${J.pct(c.fr * 100)} da renda prevista (${J.fmt(c.renda)})` : 'sem renda prevista lançada'}</small></div><b class="num">${J.fmt(c.total)}</b></li>`).join('')}</ul>` +
      (fins.length ? `<p class="muted sm">Alívio à vista: ${fins.map((x) => `${J.esc(x.p.desc)} termina em ${J.nomeMes(x.m).toLowerCase()} (${J.fmt(x.p.valor)} a menos por mês)`).join('; ')}.</p>` : '') + (pico.fr > 0.3 ? `<p class="v-out sm">Em ${J.nomeMes(pico.m).toLowerCase()}, parcelas e cartão passam de 30% da renda prevista.</p>` : ''), J.est()) : '';
    return `<div class="grid g3">
        ${J.kpi('Parcelas neste mês', J.fmt(k.totParc), `${J.plural(k.parc.length, 'parcela', 'parcelas')} em ${J.mesNome(m).toLowerCase()}`, 'layers', 'neg', 'data-act="ver" data-tipo="parcela"')}
        ${J.kpi('Falta pagar, com este mês', J.fmt(J.r2(ativas.reduce((a, l) => a + l.rest, 0))), J.plural(ativas.length, 'compra em aberto', 'compras em aberto'), 'clock', 'gold')}
        ${J.kpi('Depois deste mês', J.fmt(J.comprometimentoFuturo(m)), 'em parcelas futuras', 'calendar', '')}
      </div>${J.secao('Compras parceladas', tabela, J.btn('Nova compra', 'novo', { cls: 'sm', ic: 'plus', attrs: 'data-tipo="parcelado"' }))}${comp}`;
  };

  /* ---- Dívidas (contas atrasadas, com juros) ---- */
  J.views.dividas = () => {
    const D = J.dados, abertas = D.atrasadas.filter((a) => !a.pago);
    const total = J.r2(abertas.reduce((a, x) => a + x.valor + x.juros, 0)), juros = J.r2(abertas.reduce((a, x) => a + x.juros, 0));
    const lista = D.atrasadas.length ? `<ul class="bills">${D.atrasadas.slice().sort((a, b) => a.pago - b.pago || (a.venc < b.venc ? -1 : 1)).map((a) => `<li class="${a.pago ? 'done' : ''}"><button class="check${a.pago ? ' on' : ''}" data-act="quitar" data-id="${a.id}" aria-pressed="${a.pago}" aria-label="${a.pago ? 'Marcar como em aberto' : 'Marcar como quitada'}: ${J.esc(a.desc)}">${a.pago ? J.svg('check', 16, 2.6) : ''}</button>
      <div><b>${J.esc(a.desc)}</b><small>${a.venc ? 'venceu ' + J.dia(a.venc) + '/' + a.venc.slice(0, 4) : 'sem data'} · ${J.fmt(a.valor)} + ${J.fmt(a.juros)} de juros${a.taxa ? ` · ${J.pct(a.taxa)} a.m.` : ' · sem taxa'}${a.minimo ? ` · mín. ${J.fmt(a.minimo)}` : ''}</small></div>
      <span class="mv-v"><b class="num">${J.fmt(a.valor + a.juros)}</b>${a.pago ? J.pill('Quitada', 'ok') : J.pill('Em aberto', 'erro')}</span><span class="acts"><button class="icon-btn sm" data-act="editdiv" data-id="${a.id}" aria-label="Editar ${J.esc(a.desc)}">${J.svg('edit', 16)}</button>${J.icBtn('trash', `Excluir ${a.desc}`, 'del', `data-k="atrasadas" data-id="${a.id}"`)}</span></li>`).join('')}</ul>` : J.vazioBox('Nenhuma dívida registrada.');
    return `<div class="grid g3">
        ${J.kpi('Total em aberto', J.fmt(total), `${abertas.length} ${abertas.length === 1 ? 'dívida' : 'dívidas'}`, 'alert', 'neg')}
        ${J.kpi('Só de juros e multa', J.fmt(juros), total ? `${J.pct(juros / total * 100)} do total` : 'nada em aberto', 'trend', 'gold')}
        ${J.kpi('Quitadas', `${D.atrasadas.length - abertas.length}`, 'marcadas como pagas', 'check', 'pos')}
      </div>
      ${J.secao('Suas dívidas', lista, J.btn('Registrar dívida', 'novadiv', { cls: 'sm', ic: 'plus' }))}
      ${abertas.length ? J.secao('Simulador de quitação <em class="est">simulação</em>', J.simDividasForm(abertas) + `<div id="simdiv-r">${J.simDividasResultado()}</div>`) : ''}`;
  };

  J.modais.divida = (md) => {
    const a = md.id ? J.porId(J.dados.atrasadas, md.id) : null; if (md.id && !a) return ''; const v = a || { venc: J.HOJE };
    return J.janela(a ? 'Editar dívida' : 'Registrar dívida', `<form class="form" data-form="divida" autocomplete="off" novalidate>${J.campo('Descrição', J.inp('desc', `required maxlength="160" placeholder="Ex.: Fatura atrasada, empréstimo" value="${J.esc(v.desc || '')}"`), 'full')}${J.campo('Vencimento original', `<input name="venc" type="date" value="${v.venc || ''}">`)}${J.campo('Valor (R$)', J.money('valor', v.valor, true))}${J.campo('Juros e multa até hoje (R$)', J.money('juros', v.juros))}${J.campo('Juros ao mês (%)', `<input name="taxa" inputmode="decimal" placeholder="Ex.: 12,5" value="${v.taxa ? String(v.taxa).replace('.', ',') : ''}">`)}${J.campo('Pagamento mínimo (R$)', J.money('minimo', v.minimo))}<p class="muted sm full">Taxa e mínimo são opcionais, mas sem a taxa o simulador não sabe qual dívida cresce mais rápido.</p><div class="m-act"><button type="button" class="btn ghost" data-act="fechar">Cancelar</button><button class="btn" type="submit">Salvar</button></div></form>`);
  };
  J.envios.divida = (g, fd, f) => {
    const D = J.dados, id = u.modal.id, e = {}, valor = J.parse(g('valor')); if (!g('desc')) e.desc = 'Descreva a dívida.'; if (!(valor > 0)) e.valor = 'Informe um valor maior que zero.'; if (J.erroForm(f, e)) return false;
    const snap = J.foto(), v = { desc: g('desc').slice(0, 160), venc: g('venc'), valor, juros: Math.max(0, J.parse(g('juros'))), taxa: Math.max(0, J.parse(g('taxa'))), minimo: Math.max(0, J.parse(g('minimo'))) };
    if (id) { const a = J.porId(D.atrasadas, id), antes = Object.assign({}, a); Object.assign(a, v); J.registrar('editou', 'atrasadas', a, antes); } else { const a = Object.assign({ id: J.novoId(), pago: false }, v); D.atrasadas.push(a); J.registrar('criou', 'atrasadas', a); }
    u.modal = null; J.mudou('Dívida salva.', snap); return false;
  };
  J.acoes.novadiv = () => { u.modal = { nome: 'divida' }; }; J.acoes.editdiv = (b, id) => { u.modal = { nome: 'divida', id }; };
  J.acoes.quitar = (b, id) => { const a = J.porId(J.dados.atrasadas, id), snap = J.foto(); a.pago = !a.pago; J.registrar(a.pago ? 'quitou' : 'reabriu', 'atrasadas', a); J.mudou(a.pago ? 'Dívida quitada. Parabéns!' : 'Dívida reaberta.', snap); return false; };
  J.digitou.divpgto = (el) => { J.ui.divPgto = el.value; document.getElementById('simdiv-r').innerHTML = J.simDividasResultado(); };

  /* Avalanche (maior juros primeiro) x bola de neve (menor dívida primeiro) */
  J.ui.divPgto = J.ui.divPgto || '';
  J.simDividasForm = (abertas) => {
    const mins = J.r2(abertas.reduce((a, d) => a + (+d.minimo || 0), 0));
    return `<form class="form" data-form="simdiv" autocomplete="off">${J.campo('Quanto você consegue pagar por mês, somando todas as dívidas (R$)', `<input name="pgto" data-input="divpgto" inputmode="numeric" data-money placeholder="0,00" value="${J.ui.divPgto ? J.fmtNum(J.parse(J.ui.divPgto)) : ''}">`, 'full')}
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
