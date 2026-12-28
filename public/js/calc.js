/* Jarvis Finanças · cálculos financeiros (sempre sobre os lançamentos reais) */
'use strict';
(function (J) {
  const ativa = (f, m) => f.inicio <= m && (!f.fim || f.fim >= m) && J.mesesEntre(f.inicio, m) % (f.cada || 1) === 0;
  J.fixaAtiva = ativa;
  const cache = {};
  J.limparCache = () => { J.resetCats(); Object.keys(cache).forEach((k) => delete cache[k]); };

  /* Valor da parcela i (1 a n): divide em centavos e coloca a sobra nas primeiras, então a soma bate com o total */
  J.valorParcela = (p, i) => { const c = J.cent(p.total), b = Math.floor(c / p.n); return (b + (i <= c - b * p.n ? 1 : 0)) / 100; };
  /* Índice da parcela no mês (0 = não há): respeita o cancelamento */
  J.indiceParcela = (p, m) => { const i = J.mesesEntre(p.inicio, m) + 1; return i < 1 || i > p.n || (p.canceladaEm && m >= p.canceladaEm) ? 0 : i; };
  J.parcelasApos = (p, m) => { let t = 0; for (let i = Math.max(1, J.mesesEntre(p.inicio, m) + 2); i <= p.n; i++) if (J.indiceParcela(p, J.addMeses(p.inicio, i - 1))) t += J.cent(J.valorParcela(p, i)); return t / 100; };
  const cartaoDe = (nome) => J.dados.cartoes.find((c) => c.nome === nome) || null;
  J.cartaoDe = cartaoDe;
  const cat = (id) => (J.temCat(id) ? id : 'outros');
  const extras = (x) => ({ ident: x.ident || '', forma: x.forma || '', obs: x.obs || '', anx: x.anx || 0 });

  /* Tudo o que acontece em um mês: receitas, fixos, variáveis e parcelas */
  J.doMes = (m) => {
    if (cache[m]) return cache[m];
    const D = J.dados, pagos = D.pagos[m] || [], recs = D.recebidos[m] || {};
    const recebidoPadrao = (dia) => m < J.MES_ATUAL || (m === J.MES_ATUAL && dia <= J.HOJE_DIA);
    const fixasMes = D.fixas.filter((f) => ativa(f, m)).map((f) => {
      const o = { id: 'f' + f.id, fid: f.id, desc: f.desc, cat: f.kind === 'rec' ? undefined : cat(f.cat), tipo: f.tipo, valor: f.valores && f.valores[m] != null ? f.valores[m] : f.valor, data: J.dataNoMes(m, f.dia), fixa: true, kind: f.kind, pago: pagos.indexOf(f.id) >= 0, pag: f.pag || 'Conta corrente', origem: 'fixa', cada: f.cada || 1 };
      Object.assign(o, extras(f));
      if (f.kind === 'rec') o.recebido = recs[f.id] != null ? recs[f.id] : (recebidoPadrao(f.dia) ? o.valor : 0);
      return o;
    });
    const rec = D.receitas.filter((r) => r.data.slice(0, 7) === m).map((r) => Object.assign({}, r, { recebido: r.recebido != null ? r.recebido : r.valor, origem: 'receita' }))
      .concat(fixasMes.filter((f) => f.kind === 'rec'));
    const fix = fixasMes.filter((f) => f.kind === 'desp');
    const vari = D.despesas.filter((x) => x.data.slice(0, 7) === m).map((x) => Object.assign({}, x, { cat: cat(x.cat), pago: x.pago !== false, origem: 'despesa' }));
    const parc = D.parcelas.map((p) => {
      const i = J.indiceParcela(p, m); if (!i) return null;
      const c = cartaoDe(p.pag);
      return Object.assign({ id: 'p' + p.id, pid: p.id, desc: p.desc, cat: cat(p.cat), valor: J.valorParcela(p, i), total: p.total, i, n: p.n, inicio: p.inicio, parcela: true, data: J.dataNoMes(m, c ? c.vencimento : p.dia || 10), pag: p.pag || 'Cartão de crédito', pago: pagos.indexOf('p' + p.id) >= 0, origem: 'parcela' }, extras(p));
    }).filter(Boolean);
    const desp = fix.concat(vari, parc);
    const totRec = J.somaRec(rec), totPrev = J.soma(rec), totFix = J.soma(fix), totVar = J.soma(vari), totParc = J.soma(parc);
    const totDesp = J.r2(totFix + totVar + totParc), saldo = J.r2(totRec - totDesp);
    const pend = desp.filter((d) => !d.pago);
    const r = {
      m, rec, fix, vari, parc, desp, pend,
      totRec, totPrev, totFix, totVar, totParc, totDesp, saldo,
      totPend: J.soma(pend), aReceber: J.r2(Math.max(0, totPrev - totRec)),
      projetado: J.r2(totPrev - totDesp),
      taxa: totRec ? Math.round(saldo / totRec * 100) : 0,
      temDados: rec.length + desp.length > 0
    };
    cache[m] = r;
    return r;
  };

  J.orcamento = (catId) => +(J.dados.config.orc[catId] || 0);
  /* categorias com "pai" (Mercado, Padaria…) contam também no limite do pai; o total não soma as duas coisas */
  const doGrupo = (c, id) => c.id === id || c.pai === id;
  J.orcTotal = () => J.CATS.filter((c) => !c.pai).reduce((a, c) => a + Math.max(J.orcamento(c.id), J.CATS.filter((x) => x.pai === c.id).reduce((s, x) => s + J.orcamento(x.id), 0)), 0);
  /* Uso de cada limite definido no mês: gasto da categoria (e das filhas) contra o limite */
  J.usoOrcamento = (m) => {
    const k = J.doMes(m);
    return J.CATS.filter((c) => J.orcamento(c.id) > 0).map((c) => {
      const itens = k.desp.filter((d) => doGrupo(J.CAT[d.cat], c.id)), total = J.soma(itens), orc = J.orcamento(c.id);
      return { c, itens, total, orc, uso: total / orc };
    }).sort((a, b) => b.uso - a.uso);
  };

  J.porCategoria = (lista) => {
    const total = J.soma(lista);
    return J.CATS.map((c) => {
      const t = J.soma(lista.filter((d) => d.cat === c.id)), orc = J.orcamento(c.id);
      return { c, total: t, pct: total ? t / total * 100 : 0, orc, uso: orc ? t / orc : 0 };
    }).filter((r) => r.total > 0).sort((a, b) => b.total - a.total);
  };

  J.anoDados = (ano) => { const l = []; for (let i = 1; i <= 12; i++) l.push(J.doMes(`${ano}-${J.pad(i)}`)); return l; };
  J.historico = (m, n) => { const h = []; for (let i = n - 1; i >= 0; i--) h.push(J.doMes(J.addMeses(m, -i))); return h; };

  /* Saldo de uma conta: inicial + recebido − despesas pagas por ela − faturas pagas por ela ± transferências, até o fim do mês informado */
  J.movConta = (nome, m) => {
    const k = J.doMes(m), D = J.dados; let s = 0;
    k.rec.forEach((r) => { if (r.pag === nome) s += J.cent(r.recebido); });
    k.desp.forEach((d) => { if (d.pag === nome && d.pago) s -= J.cent(d.valor); });
    D.transferencias.forEach((t) => { if (t.data.slice(0, 7) !== m || t.data > J.HOJE) return; if (t.de === nome) s -= J.cent(t.valor); if (t.para === nome) s += J.cent(t.valor); });
    Object.keys(D.faturas).forEach((ch) => { const f = D.faturas[ch]; if (f.conta === nome && f.em.slice(0, 7) === m) s -= J.cent(f.valor); });
    return s / 100;
  };
  J.saldoConta = (conta, ate) => {
    let s = J.cent(conta.saldoInicial);
    for (let m = conta.desde || J.MES_ATUAL; m <= ate; m = J.addMeses(m, 1)) s += J.cent(J.movConta(conta.nome, m));
    return s / 100;
  };
  J.saldoTotal = (ate) => J.r2(J.dados.contas.reduce((a, c) => a + J.saldoConta(c, ate), 0));

  /* ---- Cartões: a compra entra na fatura pelo dia de fechamento ----
     Compra no dia do fechamento ou depois vai para a fatura seguinte. O mês da fatura é o do vencimento.
     Parcelas já têm o mês da fatura definido na compra. */
  J.mesFatura = (c, data) => {
    const m = data.slice(0, 7), dia = +data.slice(8, 10), F = c.fechamento || 1, V = c.vencimento || 10;
    const fecha = dia >= Math.min(F, J.diasNoMes(m)) ? J.addMeses(m, 1) : m;
    return V > F ? fecha : J.addMeses(fecha, 1);
  };
  J.fatura = (cartao, m) => {
    let itens;
    if (!cartao.id) itens = J.doMes(m).desp.filter((d) => d.pag === cartao.nome); /* "Cartão de crédito" genérico: sem fechamento, vale o mês */
    else {
      itens = [];
      for (let i = 2; i >= 0; i--) { const mm = J.addMeses(m, -i); J.doMes(mm).desp.forEach((d) => { if (d.pag === cartao.nome && (d.parcela ? mm === m : J.mesFatura(cartao, d.data) === m)) itens.push(d); }); }
    }
    const V = cartao.vencimento || 10, F = cartao.fechamento || 1, total = J.soma(itens), pend = itens.filter((d) => !d.pago);
    const venc = J.dataNoMes(m, V), fecha = cartao.id ? J.dataNoMes(V > F ? m : J.addMeses(m, -1), F) : venc;
    const paga = itens.length > 0 && !pend.length;
    const status = !itens.length ? 'vazia' : paga ? 'paga' : venc < J.HOJE ? 'vencida' : fecha <= J.HOJE ? 'fechada' : J.addMeses(J.MES_ATUAL, 2) <= m ? 'futura' : 'aberta';
    return { cartao, m, itens, pend, total, aberto: J.soma(pend), paga, venc, fecha, status, uso: cartao.limite ? total / cartao.limite : 0, pagamento: cartao.id ? J.dados.faturas[cartao.id + ':' + m] || null : null };
  };
  /* Marca a fatura como paga e, se informada, tira o valor da conta que pagou */
  J.marcarItem = (d, pago) => {
    if (d.origem === 'despesa') { const x = J.porId(J.dados.despesas, d.id); if (x) x.pago = pago; return; }
    const m = d.data.slice(0, 7), ch = d.origem === 'parcela' ? 'p' + d.pid : d.fid, l = J.dados.pagos[m] = J.dados.pagos[m] || [], p = l.indexOf(ch);
    if (pago && p < 0) l.push(ch); if (!pago && p >= 0) l.splice(p, 1);
  };
  J.pagarFatura = (c, m, conta) => {
    const f = J.fatura(c, m); if (!f.pend.length) return 0;
    const ch = c.id + ':' + m, ant = J.dados.faturas[ch];
    J.dados.faturas[ch] = { conta: conta || (ant ? ant.conta : ''), valor: J.r2((ant ? ant.valor : 0) + f.aberto), em: J.HOJE };
    f.pend.forEach((d) => J.marcarItem(d, true)); J.limparCache(); return f.aberto;
  };
  J.reabrirFatura = (c, m) => { J.fatura(c, m).itens.forEach((d) => J.marcarItem(d, false)); delete J.dados.faturas[c.id + ':' + m]; J.limparCache(); };

  /* Parcelas que ainda vão vencer depois do mês informado */
  J.comprometimentoFuturo = (m) => J.r2(J.dados.parcelas.reduce((a, p) => a + J.parcelasApos(p, m), 0));

  /* Tudo o que está em aberto, pela data em que o dinheiro sai: contas no vencimento e cada cartão cadastrado numa fatura só.
     O mês anterior só entra se você lançou receitas nele (mês acompanhado). */
  J.abertas = (ateMes) => {
    const ant = J.addMeses(J.MES_ATUAL, -1), out = [];
    for (let m = J.doMes(ant).rec.length ? ant : J.MES_ATUAL; m <= ateMes; m = J.addMeses(m, 1)) {
      J.doMes(m).pend.forEach((d) => { if (!cartaoDe(d.pag)) out.push(d); });
      J.dados.cartoes.forEach((c) => { const f = J.fatura(c, m); if (f.aberto > 0) out.push({ id: `ft${c.id}:${m}`, fatura: true, cid: c.id, fm: m, desc: `Fatura ${c.nome}`, valor: f.aberto, data: f.venc, pag: c.nome, n: f.pend.length, itens: f.pend, pago: false }); });
    }
    return out.sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));
  };
  J.proximasContas = (dias) => { const lim = dias == null ? 15 : dias; return J.abertas(J.addDias(J.HOJE, lim).slice(0, 7)).filter((d) => { const n = J.diasAte(d.data); return n >= 0 && n <= lim; }); };
  J.contasVencidas = () => J.abertas(J.MES_ATUAL).filter((d) => J.diasAte(d.data) < 0);
  /* Quando o dinheiro sai de verdade: no cartão cadastrado, no vencimento da fatura */
  J.vencimentoDe = (d) => { const c = cartaoDe(d.pag); return c && !d.fatura ? J.dataNoMes(d.parcela ? d.data.slice(0, 7) : J.mesFatura(c, d.data), c.vencimento) : d.data; };

  /* Comparação por categoria entre dois meses */
  J.compararCategorias = (k, ant) => {
    const a = J.porCategoria(k.desp), b = {}; J.porCategoria(ant.desp).forEach((r) => { b[r.c.id] = r.total; });
    return a.map((r) => ({ c: r.c, atual: r.total, antes: b[r.c.id] || 0, dif: J.r2(r.total - (b[r.c.id] || 0)) }))
      .concat(Object.keys(b).filter((id) => !a.find((r) => r.c.id === id)).map((id) => ({ c: J.CAT[id], atual: 0, antes: b[id], dif: -b[id] })))
      .sort((x, y) => Math.abs(y.dif) - Math.abs(x.dif));
  };

  /* Alertas e notificações */
  J.alertas = (m) => {
    const k = J.doMes(m), out = [];
    J.contasVencidas().forEach((d) => out.push({ tipo: 'erro', ic: 'alert', t: `${d.desc} está vencida`, d: `Venceu em ${J.dia(d.data)} · ${J.fmt(d.valor)}`, ir: 'despesas' }));
    J.proximasContas().slice(0, 6).forEach((d) => { const n = J.diasAte(d.data); out.push({ tipo: 'aviso', ic: 'clock', t: `${d.desc} ${n === 0 ? 'vence hoje' : n === 1 ? 'vence amanhã' : 'vence em ' + n + ' dias'}`, d: `${J.dia(d.data)} · ${J.fmt(d.valor)} · ${d.pag}`, ir: 'despesas' }); });
    const atr = J.dados.atrasadas.filter((x) => !x.pago);
    if (atr.length) out.push({ tipo: 'erro', ic: 'alert', t: `${atr.length} ${atr.length === 1 ? 'dívida em aberto' : 'dívidas em aberto'}`, d: `${J.fmt(atr.reduce((a, x) => a + x.valor + x.juros, 0))} com juros e multa`, ir: 'dividas' });
    J.usoOrcamento(m).filter((r) => r.uso >= 0.8 && r.uso <= 1).forEach((r) => out.push({ tipo: 'aviso', ic: 'target', t: `${r.c.nome} em ${Math.round(r.uso * 100)}% do orçamento`, d: `${J.fmt(r.total)} de ${J.fmt(r.orc)} · restam ${J.fmt(r.orc - r.total)}`, ir: 'planejamento' }));
    J.usoOrcamento(m).filter((r) => r.uso > 1).forEach((r) => out.push({ tipo: 'aviso', ic: 'target', t: `${r.c.nome} passou do orçamento`, d: `${J.fmt(r.total)} de ${J.fmt(r.orc)} (${J.fmt(r.total - r.orc)} a mais)`, ir: 'planejamento' }));
    J.dados.cartoes.forEach((c) => { const l = J.limiteOcupado(c), uso = c.limite ? l.total / c.limite : 0; if (uso >= 0.8) out.push({ tipo: 'aviso', ic: 'card', t: `${c.nome}: ${Math.round(uso * 100)}% do limite tomado`, d: `${J.fmt(l.total)} de ${J.fmt(c.limite)}, contando parcelas futuras`, ir: 'cartoes' }); });
    if (m === J.MES_ATUAL && J.analise) J.analise(m).ritmo.forEach((r) => out.push({ tipo: 'aviso', ic: 'target', t: `${r.c.nome}: no ritmo atual passa do limite`, d: `Fecharia em ${J.fmt(r.proj)} para um limite de ${J.fmt(r.orc)} (estimativa)`, ir: 'planejamento' }));
    if (m === J.MES_ATUAL && J.detectarRecorrentes) { const rd = J.detectarRecorrentes(); if (rd.length) out.push({ tipo: 'aviso', ic: 'repeat', t: rd.length === 1 ? `${rd[0].desc} parece ser um gasto fixo` : `${rd.length} gastos parecem ser fixos`, d: `${J.fmt(J.soma(rd))} por mês. Confirme para entrarem na previsão`, ir: 'recorrentes' }); }
    if (m === J.MES_ATUAL && J.fluxoProjetado) { const fx = J.fluxoProjetado(30); if (fx.negativo) out.push({ tipo: 'erro', ic: 'trend', t: `Dia ${J.dia(fx.negativo.data)} o saldo fica negativo`, d: `Projeção dos próximos 30 dias: ${J.fmt(fx.negativo.v)} (estimativa)`, ir: 'fluxo' }); }
    if (m === J.MES_ATUAL && J.backupAtrasado()) out.push({ tipo: 'aviso', ic: 'download', t: 'Faça o backup da semana', d: J.dados.config.ultimoBackup ? `Último em ${J.dia(J.dados.config.ultimoBackup)}. Os dados ficam só neste aparelho.` : 'Nenhum backup exportado ainda. Os dados ficam só neste aparelho.', ir: 'config' });
    k.parc.filter((p) => p.i === p.n).forEach((p) => out.push({ tipo: 'ok', ic: 'check', t: `Última parcela: ${p.desc}`, d: `A partir do mês que vem, ${J.fmt(p.valor)} a menos por mês`, ir: 'parcelamentos' }));
    return out;
  };

  /* Leitura inteligente do mês (só fatos dos lançamentos; estimativas marcadas) */
  J.insights = (m) => {
    const k = J.doMes(m), ant = J.doMes(J.addMeses(m, -1)), out = [];
    if (!k.temDados) return out;
    const cats = J.porCategoria(k.desp);
    if (cats[0]) out.push({ ic: 'chart', t: `${cats[0].c.nome} é onde mais vai seu dinheiro`, d: `${J.fmt(cats[0].total)}, ou ${J.pct(cats[0].pct)} das despesas de ${J.mesNome(m).toLowerCase()}.` });
    if (ant.rec.length && ant.totDesp) {
      const v = J.variacao(k.totDesp, ant.totDesp);
      if (v != null) {
        const comp = J.compararCategorias(k, ant).filter((x) => x.dif !== 0).slice(0, 2);
        const motivo = comp.length ? ' Maiores mudanças: ' + comp.map((x) => `${x.c.nome} (${x.dif > 0 ? '+' : '−'}${J.fmt(Math.abs(x.dif))})`).join(' e ') + '.' : '';
        out.push({ ic: v > 0 ? 'up' : 'down', t: `Despesas ${v > 0 ? 'subiram' : 'caíram'} ${J.pct(Math.abs(v))} em relação a ${J.mesNome(ant.m).toLowerCase()}`, d: `${J.fmt(k.totDesp)} contra ${J.fmt(ant.totDesp)}.${motivo}` });
      }
    }
    if (k.totRec) {
      const compFix = k.totFix / k.totRec * 100;
      out.push({ ic: 'calendar', t: `Gastos fixos comprometem ${J.pct(compFix)} do que entrou`, d: compFix <= 50 ? 'Dentro da referência de até 50% para gastos essenciais.' : 'Acima da referência de 50%: vale rever contratos e assinaturas.' });
    }
    const maior = k.vari.concat(k.parc).sort((a, b) => b.valor - a.valor)[0];
    if (maior) out.push({ ic: 'search', t: `Maior gasto não fixo: ${maior.desc}`, d: `${J.fmt(maior.valor)} em ${J.dia(maior.data)} (${J.CAT[maior.cat].nome}).` });
    const hist = J.historico(J.addMeses(m, -1), 3).filter((h) => h.rec.length > 0);
    if (hist.length >= 2) {
      cats.forEach((r) => {
        const med = hist.reduce((a, h) => a + J.soma(h.desp.filter((d) => d.cat === r.c.id)), 0) / hist.length;
        if (med > 0 && r.total > med * 1.3 && r.total - med > 50) out.push({ ic: 'alert', t: `${r.c.nome} acima do seu padrão`, d: `${J.fmt(r.total)} neste mês contra média de ${J.fmt(med)} nos ${hist.length} meses anteriores.` });
      });
    }
    if (k.aReceber > 0) out.push({ ic: 'clock', t: `Ainda faltam ${J.fmt(k.aReceber)} para receber`, d: 'Com isso entrando, o saldo do mês ficaria em ' + J.fmt(k.projetado) + ' (estimativa).' });
    return out;
  };
})(window.J);

/* Fluxo de caixa projetado, dia a dia, de hoje até daqui a N dias (é uma estimativa).
   Ponto de partida: saldo das contas cadastradas hoje (se houver) + o que entrou e saiu neste mês fora delas.
   Depois: receitas previstas entram na data delas; contas não pagas saem na data (as vencidas, hoje);
   compras em cartão cadastrado saem no vencimento da fatura. Previsões já vencidas e não recebidas não entram. */
(function (J) {
  J.fluxoProjetado = (dias) => {
    const D = J.dados, hoje = J.HOJE, fim = J.addDias(hoje, dias), m0 = J.MES_ATUAL, temContas = D.contas.length > 0;
    const suas = {}; D.contas.forEach((c) => { suas[c.nome] = 1; });
    /* partida: saldo das contas hoje + o que passou neste mês por fora delas (Pix, dinheiro…) */
    let inicio = temContas ? J.saldoTotal(m0) : 0;
    const k0 = J.doMes(m0);
    k0.rec.forEach((r) => { if (suas[r.pag]) { if (r.data > hoje) inicio -= r.recebido; } else if (r.data <= hoje) inicio += r.recebido; });
    k0.desp.forEach((d) => {
      if (!d.pago || suas[d.pag]) return;
      const c = J.cartaoDe(d.pag), pf = c && D.faturas[c.id + ':' + (d.parcela ? m0 : J.mesFatura(c, d.data))];
      if (!(pf && suas[pf.conta])) inicio -= d.valor; /* fatura paga por uma conta já saiu do saldo dela */
    });
    inicio = J.r2(inicio);

    const ev = [];
    J.abertas(fim.slice(0, 7)).forEach((d) => {
      const atrasada = d.data < hoje, data = atrasada ? hoje : d.data;
      if (data <= fim) ev.push({ ref: d, data, desc: d.desc, valor: -d.valor, pag: d.fatura ? J.plural(d.n, 'lançamento', 'lançamentos') : d.pag, atrasada });
    });
    for (let m = m0; m <= fim.slice(0, 7); m = J.addMeses(m, 1)) J.doMes(m).rec.forEach((r) => { if (r.data > hoje && r.data <= fim) ev.push({ ref: r, data: r.data, desc: r.desc, valor: r.valor, pag: r.pag, entrada: true }); });
    if (temContas) D.transferencias.forEach((t) => { const v = (suas[t.para] ? t.valor : 0) - (suas[t.de] ? t.valor : 0); if (v && t.data > hoje && t.data <= fim) ev.push({ data: t.data, desc: t.desc, valor: v, pag: `${t.de} para ${t.para}` }); });
    ev.sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : b.valor - a.valor));

    let saldo = inicio, menor = { v: inicio, data: hoje }, negativo = null, entradas = 0, saidas = 0;
    const porDia = [];
    ev.forEach((e) => {
      saldo = J.r2(saldo + e.valor); e.saldo = saldo;
      if (e.valor > 0) entradas += e.valor; else saidas -= e.valor;
      let g = porDia[porDia.length - 1]; if (!g || g.data !== e.data) { g = { data: e.data, itens: [] }; porDia.push(g); }
      g.itens.push(e); g.saldo = saldo;
    });
    porDia.forEach((g) => { if (g.saldo < menor.v) menor = { v: g.saldo, data: g.data }; if (g.saldo < 0 && !negativo) negativo = { v: g.saldo, data: g.data }; });
    return { inicio, fim, dias, temContas, porDia, entradas: J.r2(entradas), saidas: J.r2(saidas), final: saldo, menor, negativo, atrasadas: ev.filter((e) => e.atrasada).length };
  };
})(window.J);

/* Reserva de emergência e simulador de quitação de dívidas */
(function (J) {
  /* Custo mensal de referência: gastos fixos ativos no mês atual (moradia, contas, assinaturas…) */
  J.reserva = () => {
    const D = J.dados, meses = +D.config.reservaMeses || 6, k = J.doMes(J.MES_ATUAL);
    const custo = k.totFix, alvo = J.r2(custo * meses);
    const meta = D.metas.find((g) => /reserva/i.test(g.nome)) || null, guardado = meta ? meta.guardado : 0;
    return { meses, custo, alvo, meta, guardado, folego: custo ? guardado / custo : 0, fr: alvo ? guardado / alvo : 0 };
  };

  /* Simula mês a mês: juros sobre o saldo, mínimo em todas, o que sobra vai para a dívida-alvo.
     avalanche = maior taxa primeiro; bola de neve = menor saldo primeiro. */
  J.simularDividas = (lista, pgto, estrategia) => {
    let ds = lista.map((d) => ({ id: d.id, desc: d.desc, saldo: J.r2(d.valor + (d.juros || 0)), taxa: (+d.taxa || 0) / 100, min: +d.minimo || 0, quitadaEm: 0 }));
    const ordem = () => ds.filter((d) => d.saldo > 0.005).sort(estrategia === 'avalanche' ? (a, b) => b.taxa - a.taxa || a.saldo - b.saldo : (a, b) => a.saldo - b.saldo || b.taxa - a.taxa);
    let mes = 0, juros = 0, pago = 0;
    while (ordem().length && mes < 600) {
      mes++;
      ds.forEach((d) => { if (d.saldo > 0) { const j = J.r2(d.saldo * d.taxa); d.saldo = J.r2(d.saldo + j); juros += j; } });
      let caixa = pgto;
      ordem().forEach((d) => { const p = Math.min(d.min, d.saldo, caixa); d.saldo = J.r2(d.saldo - p); caixa -= p; pago += p; });
      for (const d of ordem()) { if (caixa <= 0) break; const p = Math.min(d.saldo, caixa); d.saldo = J.r2(d.saldo - p); caixa -= p; pago += p; }
      ds.forEach((d) => { if (d.saldo <= 0.005 && !d.quitadaEm) { d.saldo = 0; d.quitadaEm = mes; } });
      if (caixa >= pgto - 0.005 && ordem().length) return { ok: false, motivo: 'pagamento' };
    }
    if (ordem().length) return { ok: false, motivo: 'juros' };
    return { ok: true, meses: mes, juros: J.r2(juros), pago: J.r2(pago), ordem: ds.slice().sort((a, b) => a.quitadaEm - b.quitadaEm) };
  };
})(window.J);
