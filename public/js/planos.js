/* Jarvis Finanças · planos: metas, alerta de orçamento, recorrentes, cartão nos próximos meses, comparativo e gastos por dia.
   Só cálculo, sem tela. Tudo sai dos seus lançamentos. */
'use strict';
(function (J) {
  /* ---- Metas: quanto guardar por mês até a data ---- */
  J.planoMeta = (g) => {
    const falta = J.r2(Math.max(0, g.alvo - g.guardado)), fr = g.alvo ? g.guardado / g.alvo : 0;
    const dif = g.prazo ? J.mesesEntre(J.MES_ATUAL, g.prazo) : null;
    const atingida = g.alvo > 0 && g.guardado >= g.alvo, vencida = !atingida && dif != null && dif < 0;
    const meses = dif == null || dif < 0 ? 0 : Math.max(1, dif);
    /* arredonda para cima no centavo, para a soma das parcelas nunca ficar abaixo do que falta */
    const porMes = atingida || !meses ? 0 : Math.ceil(Math.round(falta * 100) / meses) / 100;
    return { falta, fr, meses, porMes, atingida, vencida };
  };
  J.guardarPorMes = () => J.r2(J.dados.metas.reduce((a, g) => a + J.planoMeta(g).porMes, 0));

  /* Guarda a data da conquista. Devolve true só no momento em que a meta passa a estar batida. */
  J.conferirMeta = (g, antes) => {
    const batida = g.alvo > 0 && g.guardado >= g.alvo;
    if (!batida) { delete g.conquistadaEm; return false; }
    if (!g.conquistadaEm) g.conquistadaEm = J.HOJE;
    return antes < g.alvo;
  };

  /* ---- Orçamento: aviso quando um lançamento cruza 80% ou 100% do limite ---- */
  const usoCat = (cat, m) => { const r = J.usoOrcamento(m).find((x) => x.c.id === cat); return r ? r.uso : 0; };
  J.comAvisoOrc = (cat, m, fazer) => {
    const ids = [cat].concat(J.CAT[cat].pai || []), antes = ids.map((c) => usoCat(c, m)); fazer(); J.limparCache();
    for (let i = 0; i < ids.length; i++) {
      const depois = usoCat(ids[i], m), nome = J.CAT[ids[i]].nome;
      if (depois > 1 && antes[i] <= 1) return ` Atenção: ${nome} passou do limite do mês (${Math.round(depois * 100)}%).`;
      if (depois >= 0.8 && antes[i] < 0.8) return ` Atenção: ${nome} chegou a ${Math.round(depois * 100)}% do limite do mês.`;
    }
    return '';
  };

  /* ---- Recorrentes: fixos cadastrados + cobranças que se repetem entre os gastos variáveis ---- */
  J.chaveDesc = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim();

  /* Um gasto é recorrente quando aparece uma única vez por mês, em meses seguidos (3, ou 2 se for Assinaturas),
     com valor parecido (até 20% de diferença) e ainda ativo (última cobrança neste mês ou no anterior). */
  J.detectarRecorrentes = () => {
    const D = J.dados, grupos = {}, ignorar = D.config.recIgnorar || [], limite = J.addMeses(J.MES_ATUAL, -1);
    const cadastradas = D.fixas.filter((f) => f.kind === 'desp' && (!f.fim || f.fim >= J.MES_ATUAL)).map((f) => J.chaveDesc(f.desc));
    D.despesas.forEach((d) => { const k = J.chaveDesc(d.desc); if (k) (grupos[k] = grupos[k] || []).push(d); });
    return Object.keys(grupos).map((chave) => {
      if (ignorar.indexOf(chave) >= 0 || cadastradas.indexOf(chave) >= 0) return null;
      const l = grupos[chave].slice().sort((a, b) => (a.data < b.data ? -1 : 1)), ult = l[l.length - 1], mUlt = ult.data.slice(0, 7);
      if (mUlt < limite || mUlt > J.MES_ATUAL) return null;
      const seq = [];
      for (let m = mUlt; ; m = J.addMeses(m, -1)) {
        const doMes = l.filter((d) => d.data.slice(0, 7) === m);
        if (doMes.length !== 1) break;
        const v = doMes[0].valor, vals = seq.map((d) => d.valor).concat(v);
        if (Math.max(...vals) > Math.min(...vals) * 1.2) break;
        seq.push(doMes[0]);
      }
      if (seq.length < (ult.cat === 'assinaturas' ? 2 : 3)) return null;
      return { chave, desc: ult.desc, cat: ult.cat, pag: ult.pag, valor: ult.valor, antes: seq[1].valor, meses: seq.length, dia: +ult.data.slice(8, 10), ultima: ult.data };
    }).filter(Boolean).sort((a, b) => b.valor - a.valor);
  };
  J.recorrentes = () => {
    const fixas = J.doMes(J.MES_ATUAL).fix.slice().sort((a, b) => b.valor - a.valor), detectadas = J.detectarRecorrentes();
    const totFixas = J.soma(fixas), totDet = J.soma(detectadas), ass = (l) => J.soma(l.filter((x) => x.cat === 'assinaturas'));
    return { fixas, detectadas, totFixas, totDet, total: J.r2(totFixas + totDet), assinaturas: J.r2(ass(fixas) + ass(detectadas)) };
  };
  /* Vira gasto fixo a partir do mês seguinte à última cobrança: o que já foi lançado não conta duas vezes */
  J.tornarFixo = (r) => {
    const f = { id: J.novoId(), kind: 'desp', desc: r.desc, cat: r.cat, valor: r.valor, dia: r.dia, inicio: J.addMeses(r.ultima.slice(0, 7), 1), fim: null, pag: r.pag };
    J.dados.fixas.push(f); return f;
  };

  /* ---- Cartão e parcelas: o que já está comprometido nos próximos meses ---- */
  const GENERICO = 'Cartão de crédito';
  J.ehCartao = (nome) => nome === GENERICO || J.dados.cartoes.some((c) => c.nome === nome);
  J.compromissos = (ini, n) => {
    const out = [];
    for (let i = 0; i < n; i++) {
      const m = J.addMeses(ini, i), k = J.doMes(m), fixos = k.fix.filter((f) => J.ehCartao(f.pag));
      const parcelas = k.totParc, fixCartao = J.soma(fixos), total = J.r2(parcelas + fixCartao);
      const renda = J.soma(k.rec);
      out.push({ m, parcelas, fixCartao, total, renda, fr: renda ? total / renda : 0, terminam: k.parc.filter((p) => p.i === p.n) });
    }
    return out;
  };
  /* Faturas previstas por cartão. Inclui o cartão genérico só se houver algo lançado nele. */
  J.faturasPrevistas = (ini, n) => {
    const meses = []; for (let i = 0; i < n; i++) meses.push(J.addMeses(ini, i));
    const cartoes = J.dados.cartoes.slice();
    if (!cartoes.some((c) => c.nome === GENERICO)) cartoes.push({ nome: GENERICO });
    const linhas = cartoes.map((c) => ({ nome: c.nome, cadastrado: !!c.id, valores: meses.map((m) => J.fatura(c, m).total) })).filter((l) => l.cadastrado || l.valores.some((v) => v > 0));
    return { meses, linhas, totais: meses.map((m, i) => J.r2(linhas.reduce((a, l) => a + l.valores[i], 0))) };
  };
  /* Limite tomado: compras em aberto nas faturas até agora + todas as parcelas que ainda vão vencer */
  J.limiteOcupado = (c) => {
    const ini = J.doMes(J.addMeses(J.MES_ATUAL, -1)).rec.length ? -1 : 0; let ab = 0;
    for (let i = ini; i <= 2; i++) J.fatura(c, J.addMeses(J.MES_ATUAL, i)).pend.forEach((d) => {
      if (d.parcela ? i <= 0 : !(d.fixa && d.data > J.HOJE)) ab += J.cent(d.valor);
    });
    const futuras = J.r2(J.dados.parcelas.filter((p) => p.pag === c.nome).reduce((a, p) => a + J.parcelasApos(p, J.MES_ATUAL), 0)), aberto = ab / 100, total = J.r2(aberto + futuras);
    return { aberto, futuras, total, livre: J.r2(Math.max(0, (c.limite || 0) - total)) };
  };

  /* ---- Comparativo com o mês anterior: só existe se ele tiver receitas lançadas ---- */
  J.comparativo = (m, ref) => {
    const k = J.doMes(m), ant = J.doMes(ref || J.addMeses(m, -1));
    if (!ant.rec.length) return { ok: false, motivo: 'sem-receitas', k, ant };
    if (!k.temDados) return { ok: false, motivo: 'mes-vazio', k, ant };
    const linha = (rot, a, b, inverso) => ({ rot, atual: a, antes: b, dif: J.r2(a - b), v: J.variacao(a, b), inverso: !!inverso });
    const linhas = [linha('Recebido', k.totRec, ant.totRec), linha('Fixos', k.totFix, ant.totFix, true), linha('Variáveis', k.totVar, ant.totVar, true), linha('Parcelas', k.totParc, ant.totParc, true), linha('Despesas', k.totDesp, ant.totDesp, true), linha('Saldo', k.saldo, ant.saldo)];
    const cats = J.compararCategorias(k, ant), nomeAnt = J.mesNome(ant.m).toLowerCase(), ins = [];
    /* mês em andamento: compara também só até o mesmo dia, para ser justo */
    let ate = null;
    if (m === J.MES_ATUAL && J.HOJE_DIA < J.diasNoMes(m)) {
      const f = (l) => J.soma(l.filter((d) => +d.data.slice(8, 10) <= J.HOJE_DIA));
      ate = { dia: J.HOJE_DIA, atual: f(k.vari), antes: f(ant.vari) };
      if (ate.antes) { const v = J.variacao(ate.atual, ate.antes); ins.push({ tom: v > 0 ? 'aviso' : 'ok', t: `Até o dia ${ate.dia}, gastos variáveis ${v > 0 ? 'maiores' : v < 0 ? 'menores' : 'iguais'}${v ? ` em ${J.pct(Math.abs(v))}` : ''}`, d: `${J.fmt(ate.atual)} agora contra ${J.fmt(ate.antes)} no mesmo ponto de ${nomeAnt}.` }); }
    }
    const subiu = cats.filter((c) => c.dif > 0)[0], caiu = cats.filter((c) => c.dif < 0)[0];
    if (subiu) ins.push({ tom: 'aviso', t: `${subiu.c.nome} foi o que mais subiu: +${J.fmt(subiu.dif)}`, d: subiu.antes ? `Passou de ${J.fmt(subiu.antes)} para ${J.fmt(subiu.atual)}.` : `Não havia gastos nessa categoria em ${nomeAnt}.` });
    if (caiu) ins.push({ tom: 'ok', t: `${caiu.c.nome} foi o que mais caiu: −${J.fmt(-caiu.dif)}`, d: caiu.atual ? `Passou de ${J.fmt(caiu.antes)} para ${J.fmt(caiu.atual)}.` : 'Nenhum gasto nessa categoria neste mês.' });
    if (k.totRec && ant.totRec) {
      const a = k.saldo / k.totRec * 100, b = ant.saldo / ant.totRec * 100;
      if (Math.abs(a - b) >= 1) ins.push({ tom: a > b ? 'ok' : 'aviso', t: a > b ? 'Sobrou uma parte maior do que entrou' : 'Sobrou uma parte menor do que entrou', d: `${J.pct(a)} do recebido neste mês, contra ${J.pct(b)} em ${nomeAnt}.` });
    }
    const fim = ant.parc.filter((p) => p.i === p.n);
    if (fim.length) ins.push({ tom: 'ok', t: `${fim.length === 1 ? 'Uma parcela terminou' : `${fim.length} parcelas terminaram`} em ${nomeAnt}`, d: `${fim.slice(0, 3).map((p) => p.desc).join(', ')}: ${J.fmt(J.soma(fim))} a menos por mês.` });
    return { ok: true, k, ant, linhas, cats, ins, ate, andamento: m === J.MES_ATUAL };
  };

  /* ---- Saldo dia a dia dentro do mês (só o que já entrou e o que já foi pago) ---- */
  J.saldoDiario = (m) => {
    const contas = J.dados.contas.filter((c) => (c.desde || J.MES_ATUAL) <= m), usa = J.dados.contas.length > 0, k = J.doMes(m);
    if (m > J.MES_ATUAL) return [];
    const nomes = contas.map((c) => c.nome), vale = (x) => !usa || nomes.indexOf(x.pag) >= 0;
    const ult = m === J.MES_ATUAL ? J.HOJE_DIA : J.diasNoMes(m), mov = {};
    /* pago ou recebido antes da data prevista conta até hoje */
    const soma = (data, v) => { const d = Math.min(ult, +data.slice(8, 10)); mov[d] = (mov[d] || 0) + v; };
    k.rec.forEach((r) => { if (vale(r)) soma(r.data, r.recebido); });
    k.desp.forEach((d) => { if (d.pago && vale(d)) soma(d.data, -d.valor); });
    if (usa) {
      J.dados.transferencias.forEach((t) => { if (t.data.slice(0, 7) !== m || t.data > J.HOJE) return; const v = (nomes.indexOf(t.para) >= 0 ? t.valor : 0) - (nomes.indexOf(t.de) >= 0 ? t.valor : 0); if (v) soma(t.data, v); });
      Object.keys(J.dados.faturas).forEach((ch) => { const f = J.dados.faturas[ch]; if (f.em.slice(0, 7) === m && nomes.indexOf(f.conta) >= 0) soma(f.em, -f.valor); });
    }
    let s = usa ? J.saldoTotal(J.addMeses(m, -1)) : 0;
    const out = [];
    for (let d = 1; d <= ult; d++) { s = J.r2(s + (mov[d] || 0)); out.push({ dia: d, data: J.dataNoMes(m, d), v: s }); }
    return out;
  };

  /* ---- Gastos por dia: variáveis (padrão) ou tudo, com fixos e parcelas ---- */
  J.gastosPorDia = (m, tudo) => {
    const k = J.doMes(m), lista = tudo ? k.desp : k.vari, dias = [];
    for (let d = 1; d <= J.diasNoMes(m); d++) dias.push({ dia: d, data: J.dataNoMes(m, d), itens: [], total: 0 });
    lista.forEach((x) => { const o = dias[+x.data.slice(8, 10) - 1]; o.itens.push(x); o.total = J.r2(o.total + x.valor); });
    const max = Math.max(0, ...dias.map((d) => d.total));
    dias.forEach((d) => { d.nivel = d.total > 0 ? Math.max(1, Math.ceil(Math.sqrt(d.total / max) * 4)) : 0; });
    return { dias, max, total: J.soma(lista), comGasto: dias.filter((d) => d.total > 0).length, inicio: new Date(m + '-01T12:00').getDay() };
  };
})(window.J);
