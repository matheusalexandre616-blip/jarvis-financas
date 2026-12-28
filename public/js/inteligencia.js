/* Jarvis Finance · inteligência: movimentos por período, saúde financeira, futuro, calendário, radar, busca e resumos.
   Tudo é calculado dos lançamentos. O que não é fato lançado sai separado como estimativa. */
'use strict';
(function (J) {
  /* ---- movimentos num intervalo de datas (inclui transferências) ---- */
  J.chaveMov = (t) => {
    const m = (t.data || '').slice(0, 7);
    return t.origem === 'receita' ? 'r' + t.id : t.origem === 'despesa' ? 'd' + t.id : t.origem === 'fixa' ? `f${t.fid}:${m}` : t.origem === 'parcela' ? `p${t.pid}:${m}` : 't' + t.id;
  };
  J.ehRec = (t) => t.origem === 'receita' || t.kind === 'rec';
  J.mesesDe = (ini, fim) => { const l = []; for (let m = ini; m <= fim && l.length < 600; m = J.addMeses(m, 1)) l.push(m); return l; };
  J.movimentos = (ini, fim) => {
    const out = [];
    J.mesesDe(ini.slice(0, 7), fim.slice(0, 7)).forEach((m) => { const k = J.doMes(m); k.rec.concat(k.desp).forEach((t) => { if (t.data >= ini && t.data <= fim) out.push(t); }); });
    J.dados.transferencias.forEach((t) => { if (t.data >= ini && t.data <= fim) out.push(Object.assign({}, t, { origem: 'transf', pag: `${t.de} → ${t.para}` })); });
    return out;
  };
  /* primeiro e último mês com algo lançado (o último vai no mínimo até o mês atual) */
  J.faixaDados = () => {
    const D = J.dados, ms = [].concat(D.receitas.map((x) => x.data.slice(0, 7)), D.despesas.map((x) => x.data.slice(0, 7)), D.transferencias.map((x) => x.data.slice(0, 7)), D.fixas.map((x) => x.inicio), D.parcelas.map((x) => x.inicio)).sort();
    return { ini: ms[0] && ms[0] < J.MES_ATUAL ? ms[0] : J.MES_ATUAL, fim: ms.length && ms[ms.length - 1] > J.MES_ATUAL ? ms[ms.length - 1] : J.MES_ATUAL };
  };

  /* ---- período do painel: mês, últimos 3, 6 ou 12 meses, ou o ano até o mês escolhido ---- */
  J.PERIODOS = [['mes', 'Mês'], ['3m', '3 meses'], ['6m', '6 meses'], ['12m', '12 meses'], ['ano', 'Ano']];
  J.periodo = (m, per) => {
    const n = per === '3m' ? 3 : per === '6m' ? 6 : per === '12m' ? 12 : per === 'ano' ? +m.slice(5, 7) : 1;
    const monta = (fim) => {
      const ks = J.historico(fim, n), s = (c) => ks.reduce((a, k) => a + J.cent(k[c]), 0) / 100;
      return { meses: ks, ini: ks[0].m, fim, rec: [].concat(...ks.map((k) => k.rec)), desp: [].concat(...ks.map((k) => k.desp)), totRec: s('totRec'), totPrev: s('totPrev'), totDesp: s('totDesp'), totFix: s('totFix'), totVar: s('totVar'), totParc: s('totParc'), totPend: s('totPend'), aReceber: s('aReceber'), saldo: s('saldo'), projetado: s('projetado'), temDados: ks.some((k) => k.temDados) };
    };
    const p = monta(m), a = monta(per === 'ano' ? J.addMeses(m, -12) : J.addMeses(m, -n));
    p.n = n; p.per = per || 'mes'; p.ant = a; p.comparavel = a.rec.length > 0;
    p.rot = n === 1 ? J.nomeMes(m) : `${J.curtoMes(p.ini)}/${p.ini.slice(2, 4)} a ${J.curtoMes(m)}/${m.slice(2, 4)}`;
    return p;
  };

  /* ---- Saúde financeira: critérios abertos, cada um de 0 a 100, com peso ---- */
  const entre = (v, pior, melhor) => Math.max(0, Math.min(100, (v - pior) / (melhor - pior) * 100));
  J.FAIXAS = [[80, 'Ótima', 'ok'], [60, 'Boa', 'ok'], [40, 'Atenção', 'aviso'], [0, 'Crítica', 'erro']];
  J.saude = (m) => {
    m = m || J.MES_ATUAL;
    const D = J.dados, ks = J.historico(m, 3).filter((k) => k.rec.length > 0), n = ks.length;
    const renda = ks.reduce((a, k) => a + (k.m >= J.MES_ATUAL ? k.totPrev : k.totRec), 0) / (n || 1), desp = ks.reduce((a, k) => a + k.totDesp, 0) / (n || 1);
    const base = n > 1 ? `média de ${n} meses` : J.mesNome(m).toLowerCase(), itens = [];
    const add = (id, nome, peso, nota, valor, ref, como, dica, ir) => itens.push({ id, nome, peso, nota: nota == null ? null : Math.round(nota), valor, ref, como, dica, ir });
    if (renda > 0) {
      const sobra = (renda - desp) / renda * 100;
      add('equilibrio', 'Equilíbrio', 20, entre(sobra, -20, 20), `${sobra >= 0 ? 'sobram' : 'faltam'} ${J.pct(Math.abs(sobra))} da renda`, 'sobrar 20% ou mais', `Renda menos despesas, dividido pela renda (${base}).`, sobra < 20 ? 'Cortar um gasto variável ou renegociar um fixo aumenta a sobra.' : '', 'planejamento');
      const fp = ks.reduce((a, k) => a + k.totFix + k.totParc, 0) / n / renda * 100;
      add('compromisso', 'Renda comprometida', 20, entre(fp, 90, 50), `${J.pct(fp)} em fixos e parcelas`, 'até 50% da renda', `Gastos fixos mais parcelas, dividido pela renda (${base}).`, fp > 50 ? 'Evite novas parcelas até alguma terminar.' : '', 'parcelamentos');
    } else { add('equilibrio', 'Equilíbrio', 20, null, 'sem renda lançada', 'sobrar 20% ou mais', 'Precisa de receitas lançadas.', '', 'receitas'); add('compromisso', 'Renda comprometida', 20, null, 'sem renda lançada', 'até 50% da renda', 'Precisa de receitas lançadas.', '', 'receitas'); }
    const venc = [].concat(...ks.map((k) => k.desp)).filter((d) => J.vencimentoDe(d) < J.HOJE), pagas = venc.filter((d) => d.pago).length;
    add('regularidade', 'Contas em dia', 15, venc.length ? pagas / venc.length * 100 : null, venc.length ? `${pagas} de ${venc.length} contas vencidas estão pagas` : 'nada venceu ainda', 'todas pagas', 'Das contas que já venceram, quantas estão marcadas como pagas.', pagas < venc.length ? 'Marque o que já pagou; pague primeiro o que tem juros.' : '', 'despesas');
    const uo = J.usoOrcamento(m), dentro = uo.filter((r) => r.uso <= 1).length;
    add('orcamento', 'Orçamento', 10, uo.length ? dentro / uo.length * 100 : null, uo.length ? `${dentro} de ${uo.length} limites respeitados` : 'nenhum limite definido', 'todos os limites respeitados', `Categorias com limite que não passaram dele em ${J.mesNome(m).toLowerCase()}.`, uo.length ? '' : 'Defina limites em Planejamento para entrar na conta.', 'planejamento');
    const r = J.reserva();
    add('reserva', 'Reserva de emergência', 15, r.meta && r.custo ? entre(r.folego, 0, r.meses) : null, r.meta && r.custo ? `${(Math.floor(r.folego * 10) / 10).toLocaleString('pt-BR')} de ${r.meses} meses de gastos fixos` : 'sem meta de reserva', `${r.meses} meses de gastos fixos`, 'Valor guardado na meta de reserva, dividido pelos gastos fixos do mês.', r.meta ? '' : 'Crie a meta da reserva em Metas.', 'metas');
    const div = J.r2(D.atrasadas.filter((a) => !a.pago).reduce((a, x) => a + x.valor + x.juros, 0));
    add('dividas', 'Dívidas em atraso', 10, renda > 0 ? entre(div / renda, 3, 0) : null, div ? `${J.fmt(div)} em aberto` : 'nenhuma registrada', 'nenhuma dívida em atraso', 'Total em Dívidas comparado com a renda de um mês. Três rendas ou mais zeram este ponto.', div ? 'Compare as estratégias de quitação em Dívidas.' : '', 'dividas');
    const ms = D.metas, not = ms.map((g) => { const p = J.planoMeta(g); return p.atingida ? 100 : p.vencida ? 0 : (g.aportes || []).some((a) => a.valor > 0 && J.diasAte(a.data) >= -60) ? 100 : 50; });
    add('metas', 'Metas', 10, ms.length ? not.reduce((a, x) => a + x, 0) / ms.length : null, ms.length ? `${not.filter((x) => x === 100).length} de ${ms.length} em andamento ou batidas` : 'nenhuma meta criada', 'todas recebendo contribuições', 'Meta batida ou com contribuição nos últimos 60 dias vale 100; parada vale 50; com prazo vencido vale 0.', '', 'metas');
    const com = itens.filter((i) => i.nota != null), peso = com.reduce((a, i) => a + i.peso, 0), ok = renda > 0 && com.length >= 3;
    const nota = ok ? Math.round(com.reduce((a, i) => a + i.nota * i.peso, 0) / peso) : null, fx = ok ? J.FAIXAS.find((f) => nota >= f[0]) : null;
    com.forEach((i) => { i.pesoReal = i.peso / peso * 100; });
    const ordem = com.slice().sort((a, b) => (100 - b.nota) * b.peso - (100 - a.nota) * a.peso);
    return { m, ok, nota, faixa: fx ? fx[1] : '', tom: fx ? fx[2] : '', itens, usados: com.length, meses: n, ajudam: com.filter((i) => i.nota >= 70).sort((a, b) => b.nota * b.peso - a.nota * a.peso), pesam: ordem.filter((i) => i.nota < 70) };
  };

  /* ---- Futuro financeiro: 3 cenários dia a dia ----
     lançado = você já registrou com data (parcelas, faturas, contas e receitas avulsas)
     recorrente = repetição das receitas e gastos fixos
     estimado = gasto variável pela média dos últimos meses completos */
  J.mediaVariavel = () => {
    const l = []; for (let i = 1; i <= 6 && l.length < 3; i++) { const k = J.doMes(J.addMeses(J.MES_ATUAL, -i)); if (k.rec.length && k.vari.length) l.push(k.totVar); }
    return { valor: l.length ? J.r2(l.reduce((a, x) => a + x, 0) / l.length) : 0, meses: l.length };
  };
  J.PREMISSAS = () => ({ renda: 0, gasto: 0, extra: 0, corte: 0, compra: 0, vezes: 1, varMensal: null });
  J.futuro = (dias, prem) => {
    const p = Object.assign(J.PREMISSAS(), prem || {}), f = J.fluxoProjetado(dias), mv = J.mediaVariavel(), media = p.varMensal != null ? p.varMensal : mv.valor;
    const tot = { lancado: { ent: 0, sai: 0 }, recorrente: { ent: 0, sai: 0 }, estimado: { ent: 0, sai: 0 } }, porDia = {};
    const no = (d) => (porDia[d] = porDia[d] || { ent: 0, recEnt: 0, sai: 0, est: 0, fimMes: false });
    f.porDia.forEach((g) => g.itens.forEach((e) => {
      const o = no(e.data), r = e.ref || {};
      if (e.valor > 0) { if (r.fixa) { o.recEnt += e.valor; tot.recorrente.ent += e.valor; } else { o.ent += e.valor; tot.lancado.ent += e.valor; } } else {
        const v = -e.valor, fixo = r.fatura ? J.soma(r.itens.filter((x) => x.fixa)) : r.fixa ? v : 0;
        o.sai += v; tot.recorrente.sai += fixo; tot.lancado.sai += v - fixo;
      }
    }));
    /* o que falta gastar da média em cada mês, espalhado pelos dias */
    J.mesesDe(J.MES_ATUAL, f.fim.slice(0, 7)).forEach((m) => {
      const falta = Math.max(0, media - J.doMes(m).totVar), dm = J.diasNoMes(m), ini = m === J.MES_ATUAL ? J.HOJE_DIA + 1 : 1, n = dm - ini + 1;
      for (let d = ini; d <= dm; d++) { const data = J.dataNoMes(m, d); if (data > f.fim) break; const o = no(data); o.est += falta / n; tot.estimado.sai += falta / n; if (d === dm) o.fimMes = true; }
    });
    const compraMes = p.compra > 0 ? { total: p.compra, n: Math.max(1, Math.min(48, p.vezes || 1)) } : null;
    const cen = (id, nome, desc, fr, fg, extra, corte, compra) => {
      let s = f.inicio, ent = 0, sai = 0, menor = { v: s, data: J.HOJE }, neg = s < 0 ? { v: s, data: J.HOJE } : null, parc = 0; const pontos = [{ data: J.HOJE, v: J.r2(s) }], fimMes = {};
      for (let i = 0; i <= dias; i++) {
        const data = J.addDias(J.HOJE, i), o = porDia[data]; let e = 0, g = 0;
        if (o) { e = o.ent + o.recEnt * fr; g = o.sai + o.est * fg; if (o.fimMes) { e += extra; g -= Math.min(corte, media * fg); } }
        if (compra && i && +data.slice(8, 10) === 10 && parc < compra.n) { parc++; g += J.valorParcela(compra, parc); }
        s += e - g; ent += e; sai += g;
        if (i) pontos.push({ data, v: J.r2(s) }); else pontos[0].v = J.r2(s);
        fimMes[data.slice(0, 7)] = J.r2(s);
        if (s < menor.v) menor = { v: J.r2(s), data }; if (s < -0.004 && !neg) neg = { v: J.r2(s), data };
      }
      return { id, nome, desc, pontos, final: J.r2(s), entradas: J.r2(ent), saidas: J.r2(sai), menor, negativo: neg, fimMes };
    };
    const cenarios = [
      cen('conservador', 'Conservador', 'renda fixa 10% menor e gasto variável 15% maior', 0.9, 1.15, 0, 0, null),
      cen('esperado', 'Esperado', 'o que está lançado, os fixos e a sua média de gasto variável', 1, 1, 0, 0, null),
      cen('alternativo', 'Alternativo', 'com as suas premissas abaixo', 1 + p.renda / 100, 1 + p.gasto / 100, p.extra, p.corte, compraMes)
    ];
    Object.keys(tot).forEach((k) => { tot[k].ent = J.r2(tot[k].ent); tot[k].sai = J.r2(tot[k].sai); });
    return { dias, inicio: f.inicio, fim: f.fim, temContas: f.temContas, media: mv, varMensal: media, tot, cenarios, premissas: p, atrasadas: f.atrasadas };
  };

  /* ---- Calendário ---- */
  J.TIPOS_EV = { receita: ['Receita', 'var(--pos)'], despesa: ['Despesa ou conta', 'var(--neg)'], cartao: ['Compra no cartão', 'var(--c-azul)'], fatura: ['Fatura', 'var(--gold)'], parcela: ['Parcela', 'var(--c-roxo)'], transf: ['Transferência', 'var(--mut)'], meta: ['Prazo de meta', 'var(--c-ciano)'] };
  J.eventos = (ini, fim) => {
    const out = J.movimentos(ini, fim).filter((t) => !(t.parcela && J.cartaoDe(t.pag))).map((t) => ({
      data: t.data, desc: t.desc + (t.parcela ? ` (${t.i}/${t.n})` : ''), valor: J.ehRec(t) ? (t.recebido || t.valor) : t.valor, entrada: J.ehRec(t),
      tipo: J.ehRec(t) ? 'receita' : t.origem === 'transf' ? 'transf' : J.cartaoDe(t.pag) ? 'cartao' : t.parcela ? 'parcela' : 'despesa', chave: J.chaveMov(t), ok: J.ehRec(t) ? t.recebido >= t.valor : t.origem === 'transf' || t.pago, sub: t.pag, conta: !J.cartaoDe(t.pag)
    }));
    J.mesesDe(ini.slice(0, 7), fim.slice(0, 7)).forEach((m) => J.dados.cartoes.forEach((c) => { const f = J.fatura(c, m); if (f.total && f.venc >= ini && f.venc <= fim) out.push({ data: f.venc, desc: `Fatura ${c.nome}`, valor: f.paga ? f.total : f.aberto, tipo: 'fatura', ok: f.paga, sub: J.plural(f.itens.length, 'lançamento', 'lançamentos'), cartao: c.id, m, conta: true }); }));
    J.dados.metas.forEach((g) => { if (!g.prazo) return; const d = J.dataNoMes(g.prazo, 31); if (d >= ini && d <= fim) out.push({ data: d, desc: `Prazo: ${g.nome}`, valor: J.planoMeta(g).falta, tipo: 'meta', meta: g.id, ok: J.planoMeta(g).atingida, sub: 'falta guardar' }); });
    return out.sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : b.valor - a.valor));
  };

  /* ---- Radar de despesas ---- */
  J.cfgRadar = () => { const c = J.dados.config; c.radar = Object.assign({ dup: true, dupDias: 3, cresc: true, crescPct: 30, fora: true, foraVezes: 2.5, rec: true, aumento: true, venc: true, vencDias: 7, ignorar: [] }, c.radar || {}); if (!Array.isArray(c.radar.ignorar)) c.radar.ignorar = []; return c.radar; };
  J.radar = () => {
    const D = J.dados, c = J.cfgRadar(), m = J.MES_ATUAL, out = [], k = J.doMes(m);
    const add = (o) => { if (c.ignorar.indexOf(o.id) < 0) out.push(o); };
    if (c.dup) {
      const lim = J.addDias(J.HOJE, -62), l = D.despesas.filter((d) => d.data >= lim).sort((a, b) => (a.data < b.data ? -1 : 1)), visto = {};
      const quem = (d) => J.chaveDesc(d.ident || d.desc);
      l.forEach((a, i) => { if (visto[a.id]) return; const g = [a]; for (let j = i + 1; j < l.length; j++) { const b = l[j]; if (J.diasAte(b.data) - J.diasAte(a.data) > c.dupDias) break; if (b.valor === a.valor && (quem(a) === quem(b) || J.chaveDesc(a.desc) === J.chaveDesc(b.desc))) { g.push(b); visto[b.id] = 1; } } if (g.length > 1) add({ id: `dup:${g.map((x) => x.id).join('-')}`, tipo: 'dup', tom: 'erro', ic: 'copy', t: `${a.desc}: ${g.length} lançamentos iguais`, d: `${J.fmt(a.valor)} em ${g.map((x) => J.dia(x.data)).join(' e ')}. Pode ser cobrança ou lançamento repetido.`, origem: `Mesmo valor e mesmo nome em até ${c.dupDias} dias.`, chaves: g.map((x) => 'd' + x.id), valor: J.r2(a.valor * (g.length - 1)) }); });
    }
    const rec = J.detectarRecorrentes(), chavesDe = (r) => D.despesas.filter((d) => J.chaveDesc(d.desc) === r.chave).map((d) => 'd' + d.id);
    if (c.aumento) {
      rec.filter((r) => r.valor > r.antes).forEach((r) => add({ id: `aum:${r.chave}:${r.ultima.slice(0, 7)}`, tipo: 'aumento', tom: 'aviso', ic: 'trend', t: `${r.desc} subiu ${J.pct(J.variacao(r.valor, r.antes))}`, d: `De ${J.fmt(r.antes)} para ${J.fmt(r.valor)}: ${J.fmt((r.valor - r.antes) * 12)} a mais por ano.`, origem: 'Comparação com a cobrança do mês anterior.', chaves: chavesDe(r), valor: J.r2(r.valor - r.antes) }));
      D.fixas.filter((f) => f.kind === 'desp' && f.inicio > J.addMeses(m, -3) && f.inicio <= J.addMeses(m, 1)).forEach((f) => { const a = D.fixas.find((x) => x.id !== f.id && x.kind === 'desp' && x.fim === J.addMeses(f.inicio, -1) && J.chaveDesc(x.desc) === J.chaveDesc(f.desc)); if (a && f.valor > a.valor) add({ id: `aumf:${f.id}`, tipo: 'aumento', tom: 'aviso', ic: 'trend', t: `${f.desc} subiu ${J.pct(J.variacao(f.valor, a.valor))}`, d: `De ${J.fmt(a.valor)} para ${J.fmt(f.valor)} a partir de ${J.nomeMes(f.inicio).toLowerCase()}.`, origem: 'Mudança no valor do gasto fixo.', chaves: [`f${f.id}:${f.inicio}`, `f${a.id}:${a.fim}`], valor: J.r2(f.valor - a.valor) }); });
    }
    if (c.rec) rec.forEach((r) => add({ id: `rec:${r.chave}`, tipo: 'rec', tom: 'neutro', ic: 'repeat', t: `${r.desc} se repete há ${r.meses} meses`, d: `${J.fmt(r.valor)} por mês, perto do dia ${r.dia}. Ainda não está nos gastos fixos.`, origem: 'Uma cobrança por mês, em meses seguidos, com valor parecido.', chaves: chavesDe(r), recorrente: r.chave, valor: r.valor }));
    const hist = J.historico(J.addMeses(m, -1), 3).filter((h) => h.rec.length > 0);
    if (c.cresc && hist.length >= 2) J.porCategoria(k.desp).forEach((r) => {
      const med = hist.reduce((a, h) => a + J.soma(h.desp.filter((d) => d.cat === r.c.id)), 0) / hist.length;
      if (med > 0 && r.total > med * (1 + c.crescPct / 100) && r.total - med > 30) add({ id: `cresc:${r.c.id}:${m}`, tipo: 'cresc', tom: 'aviso', ic: 'up', t: `${r.c.nome} cresceu ${J.pct(J.variacao(r.total, med))}`, d: `${J.fmt(r.total)} neste mês contra média de ${J.fmt(med)}.`, origem: `Média dos ${hist.length} meses anteriores. Aviso a partir de ${c.crescPct}% de aumento.`, chaves: k.desp.filter((d) => d.cat === r.c.id).map(J.chaveMov), valor: J.r2(r.total - med) });
    });
    if (c.fora) k.vari.forEach((d) => {
      const ini = J.addMeses(m, -6), l = D.despesas.filter((x) => x.id !== d.id && x.cat === d.cat && x.data.slice(0, 7) >= ini && x.data <= d.data);
      if (l.length < 4) return; const med = J.soma(l) / l.length;
      if (d.valor > med * c.foraVezes && d.valor > 50) add({ id: `fora:${d.id}`, tipo: 'fora', tom: 'aviso', ic: 'search', t: `${d.desc} saiu do seu padrão`, d: `${J.fmt(d.valor)} em ${J.CAT[d.cat].nome}, onde a compra média é ${J.fmt(med)}.`, origem: `Média de ${l.length} compras da categoria nos últimos 6 meses.`, chaves: ['d' + d.id], valor: d.valor });
    });
    if (c.venc) {
      J.contasVencidas().forEach((d) => add({ id: `vc:${d.id}:${d.data}`, tipo: 'venc', tom: 'erro', ic: 'alert', t: `${d.desc} venceu em ${J.dia(d.data)}`, d: `${J.fmt(d.valor)} sem pagamento marcado.`, origem: 'Vencimento passou e a conta está pendente.', chaves: (d.itens || [d]).map(J.chaveMov), valor: d.valor }));
      J.proximasContas(c.vencDias).forEach((d) => { const n = J.diasAte(d.data); add({ id: `vp:${d.id}:${d.data}`, tipo: 'venc', tom: n <= 2 ? 'aviso' : 'neutro', ic: 'clock', t: `${d.desc} vence ${n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`}`, d: `${J.fmt(d.valor)} · ${J.dia(d.data)}`, origem: `Contas em aberto nos próximos ${c.vencDias} dias.`, chaves: (d.itens || [d]).map(J.chaveMov), valor: d.valor }); });
    }
    const ord = { erro: 0, aviso: 1, neutro: 2 };
    return out.sort((a, b) => ord[a.tom] - ord[b.tom]);
  };

  /* ---- Busca em tudo ---- */
  J.casaBusca = (t, q) => {
    const n = J.semAcento(q).trim(); if (!n) return true;
    const texto = J.semAcento([t.desc, t.ident, t.obs, t.pag, t.forma, t.tipo, t.cat ? J.CAT[t.cat].nome : '', J.dia(t.data || ''), J.fmtNum(t.valor || 0)].join(' '));
    return n.split(/\s+/).every((p) => texto.indexOf(p) >= 0 || (/^\d+([.,]\d+)?$/.test(p) && Math.abs(J.parse(p) - (t.valor || 0)) < 0.005));
  };
  J.buscar = (q) => {
    const n = J.semAcento(q).trim(), D = J.dados, out = []; if (n.length < 2) return out;
    const tem = (s) => J.semAcento(s).indexOf(n) >= 0;
    J.SECOES.forEach((g) => g.itens.forEach((i) => { if (tem(i[1]) || tem(i[3] || '')) out.push({ g: 'Telas', t: i[1], d: g.grupo, ic: i[2], tab: i[0] }); }));
    D.contas.filter((c) => tem(c.nome)).forEach((c) => out.push({ g: 'Contas e cartões', t: c.nome, d: `Conta · ${J.fmt(J.saldoConta(c, J.MES_ATUAL))}`, ic: 'bank', tab: 'contas' }));
    D.cartoes.filter((c) => tem(c.nome)).forEach((c) => out.push({ g: 'Contas e cartões', t: c.nome, d: 'Cartão de crédito', ic: 'card', tab: 'cartoes' }));
    D.metas.filter((c) => tem(c.nome)).forEach((c) => out.push({ g: 'Metas', t: c.nome, d: `${J.fmt(c.guardado)} de ${J.fmt(c.alvo)}`, ic: 'target', tab: 'metas' }));
    const fx = J.faixaDados(), visto = {}, movs = J.movimentos(fx.ini + '-01', J.dataNoMes(fx.fim, 31)).filter((t) => J.casaBusca(t, q)).sort(J.porData);
    /* fixos e parcelas aparecem uma vez só, no mês mais próximo de hoje */
    movs.forEach((t) => { const ch = t.origem === 'fixa' ? 'f' + t.fid : t.origem === 'parcela' ? 'p' + t.pid : J.chaveMov(t); const ant = visto[ch]; if (ant && Math.abs(J.diasAte(ant.data)) <= Math.abs(J.diasAte(t.data))) return; visto[ch] = t; });
    const l = Object.keys(visto).map((x) => visto[x]).sort(J.porData);
    l.slice(0, 12).forEach((t) => out.push({ g: 'Lançamentos', t: t.desc, d: `${J.dia(t.data)}/${t.data.slice(2, 4)} · ${t.origem === 'transf' ? 'Transferência' : J.ehRec(t) ? t.tipo || 'Receita' : J.CAT[t.cat].nome} · ${J.fmt(t.valor)}`, ic: t.origem === 'transf' ? 'swap' : J.ehRec(t) ? 'down' : 'up', chave: J.chaveMov(t) }));
    out.total = l.length; return out;
  };

  /* ---- Resumo de um intervalo (semana ou mês), só com fatos ---- */
  J.resumoPeriodo = (ini, fim) => {
    const l = J.movimentos(ini, fim), rec = l.filter((t) => J.ehRec(t)), desp = l.filter((t) => !J.ehRec(t) && t.origem !== 'transf');
    const n = J.diasAte(fim) - J.diasAte(ini) + 1, a = J.movimentos(J.addDias(ini, -n), J.addDias(ini, -1)).filter((t) => !J.ehRec(t) && t.origem !== 'transf');
    return { ini, fim, rec: J.somaRec(rec), desp: J.soma(desp), saldo: J.r2(J.somaRec(rec) - J.soma(desp)), n: rec.length + desp.length, cats: J.porCategoria(desp), maior: desp.filter((d) => d.origem === 'despesa').sort((x, y) => y.valor - x.valor)[0] || null, antes: a.length ? J.soma(a) : null };
  };
  /* segunda a domingo da semana que contém a data */
  J.semanaDe = (d) => { const w = (new Date(d + 'T12:00').getDay() + 6) % 7, ini = J.addDias(d, -w); return { ini, fim: J.addDias(ini, 6) }; };
  J.textoResumo = (r) => (r.n ? `Entraram ${J.fmt(r.rec)} e as despesas somaram ${J.fmt(r.desp)}.${r.cats[0] ? ` Maior categoria: ${r.cats[0].c.nome} (${J.fmt(r.cats[0].total)}).` : ''}${r.antes != null ? ` No período anterior foram ${J.fmt(r.antes)} em despesas.` : ''}` : 'Nenhum lançamento no período.');

  /* ---- Metas: em quanto tempo chega ---- */
  J.projecaoMeta = (g, porMes) => {
    const falta = Math.max(0, J.r2(g.alvo - g.guardado)); if (!falta) return { meses: 0, m: J.MES_ATUAL };
    if (!(porMes > 0)) return null; const n = Math.ceil(J.cent(falta) / J.cent(porMes)); return n > 1200 ? null : { meses: n, m: J.addMeses(J.MES_ATUAL, n) };
  };
  /* ritmo real: média mensal das contribuições dos últimos 90 dias (ou desde a primeira, se for mais nova) */
  J.ritmoMeta = (g) => {
    const l = (g.aportes || []).filter((a) => J.diasAte(a.data) > -90); if (!l.length) return 0;
    const ini = Math.max(...l.map((a) => -J.diasAte(a.data))); return J.r2(Math.max(0, J.soma(l)) / Math.max(1, Math.min(3, ini / 30)));
  };

  /* ---- por identificação ou forma de pagamento ---- */
  J.agrupar = (lista, chave) => {
    const mapa = {}, total = J.soma(lista); lista.forEach((d) => { const n = String(chave(d) || '').trim() || 'Não informado', k = J.semAcento(n); const o = mapa[k] = mapa[k] || { nome: n, itens: [] }; o.itens.push(d); });
    return Object.keys(mapa).map((k) => { const o = mapa[k]; o.total = J.soma(o.itens); o.pct = total ? o.total / total * 100 : 0; return o; }).sort((a, b) => b.total - a.total);
  };
})(window.J);
