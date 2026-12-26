/* Jarvis Finanças · analista financeiro: raio-X do mês, limite por dia, 50/30/20, ritmo do orçamento e recomendações.
   Só fatos dos seus lançamentos; o que é projeção vem marcado como estimativa. */
'use strict';
(function (J) {
  /* Necessidades: o que mantém a casa funcionando. Desejos: o resto. */
  J.NECESSIDADES = ['moradia', 'alimentacao', 'transporte', 'saude', 'educacao'];

  J.analise = (m) => {
    m = m || J.MES_ATUAL;
    const k = J.doMes(m), atual = m === J.MES_ATUAL, D = J.dados;
    const renda = k.totPrev || k.totRec, dm = J.diasNoMes(m);
    const diasRest = atual ? dm - J.HOJE_DIA + 1 : 0;
    const livre = J.r2(renda - k.totDesp);
    const necess = J.soma(k.desp.filter((d) => J.NECESSIDADES.indexOf(d.cat) >= 0)), desejos = J.r2(k.totDesp - necess);
    const pct = (v) => (renda ? v / renda * 100 : 0);
    const regra = { necess, desejos, sobra: livre, pNecess: pct(necess), pDesejos: pct(desejos), pSobra: pct(livre) };
    const abertas = D.atrasadas.filter((a) => !a.pago), divTotal = J.r2(abertas.reduce((a, x) => a + x.valor + (x.juros || 0), 0));

    /* ritmo: variáveis até hoje projetados para o mês inteiro + fixos e parcelas da categoria (estimativa) */
    const ritmo = [];
    if (atual && J.HOJE_DIA >= 5) {
      J.CATS.forEach((c) => {
        const orc = J.orcamento(c.id); if (!orc) return;
        const varHoje = J.soma(k.vari.filter((d) => d.cat === c.id && d.data <= J.HOJE));
        const fixos = J.soma(k.fix.concat(k.parc).filter((d) => d.cat === c.id));
        const varMes = J.soma(k.vari.filter((d) => d.cat === c.id));
        const proj = J.r2(Math.max(varMes, varHoje / J.HOJE_DIA * dm) + fixos);
        if (proj > orc) ritmo.push({ c, orc, proj, gasto: J.r2(varMes + fixos), excesso: J.r2(proj - orc) });
      });
    }

    const res = J.reserva ? J.reserva() : null;
    const recs = [];
    const venc = J.contasVencidas();
    if (venc.length) recs.push({ tom: 'erro', t: `Regularize ${venc.length} ${venc.length === 1 ? 'conta vencida' : 'contas vencidas'} (${J.fmt(J.soma(venc))})`, d: 'Conta atrasada gera multa e juros todo dia. Se já pagou, marque como paga para os números ficarem certos.', ir: 'despesas' });
    if (abertas.length) {
      const cara = abertas.slice().sort((a, b) => (+b.taxa || 0) - (+a.taxa || 0))[0];
      recs.push({ tom: 'erro', t: cara.taxa ? `Ataque primeiro: ${cara.desc} (${J.pct(cara.taxa)} ao mês)` : `Dívidas em aberto: ${J.fmt(divTotal)}`, d: cara.taxa ? 'É a dívida que mais cresce. Pague o mínimo nas outras e coloque o que sobrar nela. Compare as estratégias no simulador de Dívidas.' : 'Informe a taxa de juros de cada dívida para eu dizer qual quitar primeiro.', ir: 'dividas' });
    }
    if (renda && k.totParc / renda > 0.3) recs.push({ tom: 'aviso', t: `Parcelas tomam ${J.pct(k.totParc / renda * 100)} da renda`, d: 'Acima de 30% o orçamento fica sem folga. Evite novas compras parceladas até alguma terminar.', ir: 'parcelamentos' });
    if (renda && regra.pNecess > 50) {
      const topFix = k.fix.slice().sort((a, b) => b.valor - a.valor).slice(0, 3);
      recs.push({ tom: 'aviso', t: `Necessidades em ${J.pct(regra.pNecess)} da renda (referência: 50%)`, d: topFix.length ? `Os maiores fixos são ${topFix.map((f) => `${f.desc} (${J.fmt(f.valor)})`).join(', ')}. Renegociar um deles libera dinheiro todo mês.` : 'Vale rever contratos e contas da casa.', ir: 'despesas' });
    }
    if (renda && regra.pDesejos > 30) {
      const top = J.porCategoria(k.desp.filter((d) => J.NECESSIDADES.indexOf(d.cat) < 0))[0];
      recs.push({ tom: 'aviso', t: `Desejos em ${J.pct(regra.pDesejos)} da renda (referência: 30%)`, d: top ? `${top.c.nome} é o maior: ${J.fmt(top.total)}. Um limite por categoria em Planejamento ajuda a segurar.` : 'Defina limites por categoria em Planejamento.', ir: 'planejamento' });
    }
    ritmo.forEach((r) => recs.push({ tom: 'aviso', t: `${r.c.nome}: no ritmo atual fecha em ${J.fmt(r.proj)}`, d: `O limite é ${J.fmt(r.orc)}. Para não passar, segure ${J.fmt(r.excesso)} até o fim do mês (estimativa).`, ir: 'planejamento' }));
    if (res && res.custo && res.folego < 1 && !abertas.length) recs.push({ tom: 'aviso', t: 'Comece a reserva de emergência', d: `Hoje ela cobre menos de 1 mês de gastos fixos. ${livre > 0 ? `Guardar ${J.fmt(Math.min(livre, J.r2(res.alvo / 12)))} por mês é um bom começo.` : 'Primeiro, crie uma sobra mensal.'}`, ir: 'metas' });
    if (!J.orcTotal()) recs.push({ tom: 'neutro', t: 'Defina limites por categoria', d: 'Com um limite, eu aviso aos 80% e quando passar, e calculo o ritmo de gasto.', ir: 'planejamento' });
    if (renda && livre > 0 && !recs.some((r) => r.tom === 'erro')) recs.push({ tom: 'ok', t: `Sobra prevista de ${J.fmt(livre)} (${J.pct(regra.pSobra)} da renda)`, d: regra.pSobra >= 20 ? 'Dentro da meta de guardar 20%. Mande para a reserva ou para uma meta logo que o dinheiro entrar.' : 'Abaixo dos 20% de referência. Pequenos cortes em desejos ajudam a chegar lá.', ir: 'metas' });

    return { m, k, atual, renda, livre, diasRest, porDia: diasRest ? J.r2(livre / diasRest) : 0, regra, ritmo, recs, divTotal, comprParc: renda ? k.totParc / renda * 100 : 0 };
  };

  /* Bloco de barras da regra 50/30/20 */
  const barra = (rot, valor, p, ref, ruim) => `<div class="rx-b"><div class="mini-row"><span>${rot}</span><b class="num">${J.fmt(valor)} · ${J.pct(Math.max(0, p))}</b></div>
    <div class="prog rx-p"><i style="width:${Math.max(0, Math.min(100, p)).toFixed(1)}%;background:${ruim ? 'var(--neg)' : 'var(--pos)'}"></i><span class="rx-ref" style="left:${ref}%" title="referência ${ref}%"></span></div><small class="muted">referência: ${rot === 'Sobra' ? 'pelo menos' : 'até'} ${ref}%</small></div>`;

  J.raioX = (m) => {
    const a = J.analise(m);
    if (!a.k.temDados) return J.vazioBox('Lance receitas e despesas para o raio-X do mês.');
    if (!a.renda) return J.vazioBox('Lance a renda do mês (salário e outras entradas) para eu calcular o raio-X.');
    const r = a.regra;
    const topo = `<div class="grid g3 sim-r">
      <div class="box ${a.livre < 0 ? '' : 'hl'}"><span class="lbl">${a.atual ? 'Pode gastar por dia até o fim do mês' : 'Sobra do mês'}</span><b class="num ${a.livre < 0 ? 'v-out' : 'v-in'}">${a.atual ? (a.livre > 0 ? J.fmt(a.porDia) : 'R$ 0,00') : J.fmt(a.livre)}</b><small class="muted">${a.atual ? (a.livre > 0 ? `${J.fmt(a.livre)} livres em ${a.diasRest} ${a.diasRest === 1 ? 'dia' : 'dias'}` : `despesas passam a renda em ${J.fmt(-a.livre)}`) : 'renda − despesas'}</small></div>
      <div class="box"><span class="lbl">Parcelas sobre a renda</span><b class="num ${a.comprParc > 30 ? 'v-out' : ''}">${J.pct(a.comprParc)}</b><small class="muted">referência: até 30%</small></div>
      <div class="box"><span class="lbl">Dívidas em aberto</span><b class="num ${a.divTotal ? 'v-out' : ''}">${J.fmt(a.divTotal)}</b><small class="muted">${a.divTotal ? `${(Math.round(a.divTotal / a.renda * 10) / 10).toLocaleString('pt-BR')}x a renda do mês` : 'nenhuma registrada'}</small></div></div>`;
    const regra = `<div class="rx-regra">${barra('Necessidades', r.necess, r.pNecess, 50, r.pNecess > 50)}${barra('Desejos', r.desejos, r.pDesejos, 30, r.pDesejos > 30)}${barra('Sobra', r.sobra, r.pSobra, 20, r.pSobra < 20)}</div>
      <p class="muted sm">Renda do mês: ${J.fmt(a.renda)} (prevista). Necessidades = moradia, alimentação, transporte, saúde e educação. Parcelas entram na categoria da compra.</p>`;
    const recs = a.recs.length ? `<ul class="rx-recs">${a.recs.map((x) => `<li class="${x.tom}"><button data-act="tab" data-tab="${x.ir}"><b>${J.esc(x.t)}</b><span>${J.esc(x.d)}</span></button></li>`).join('')}</ul>` : '<p class="muted">Nada pedindo atenção agora. Continue lançando tudo.</p>';
    return `${topo}<h3 class="sub">Regra 50/30/20</h3>${regra}<h3 class="sub">O que eu faria agora</h3>${recs}`;
  };

  /* respostas do chat */
  J.responderAnalista = (t) => {
    if (/por dia|di[aá]ria|at[eé] o fim do m[eê]s|quanto (eu )?posso gastar\s*\??$/.test(t)) {
      const a = J.analise(J.MES_ATUAL);
      if (!a.renda) return 'Lance a renda do mês para eu calcular quanto dá para gastar por dia.';
      return a.livre > 0 ? `Pelos seus lançamentos, sobram ${J.fmt(a.livre)} até o fim de ${J.mesNome(J.MES_ATUAL).toLowerCase()} depois de todas as contas (inclusive as pendentes). Dá ${J.fmt(a.porDia)} por dia nos próximos ${a.diasRest} dias.` : `As despesas do mês já passam a renda prevista em ${J.fmt(-a.livre)}. O ideal agora é segurar gastos que não são essenciais.`;
    }
    if (/raio|diagn[oó]stico|an[aá]lise|analisa|conselho|dica|o que (eu )?fa[cç]o|como melhorar|50\/30\/20/.test(t)) {
      const a = J.analise(J.ui.mes);
      if (!a.renda) return 'Lance a renda do mês para eu montar o raio-X.';
      const r = a.regra;
      return `Raio-X de ${J.mesNome(a.m).toLowerCase()}:\n• Necessidades: ${J.pct(r.pNecess)} da renda (referência 50%)\n• Desejos: ${J.pct(r.pDesejos)} (referência 30%)\n• Sobra: ${J.pct(r.pSobra)} (referência 20%)\n• Parcelas: ${J.pct(a.comprParc)} da renda` + (a.recs.length ? '\nO que eu faria agora:\n' + a.recs.slice(0, 4).map((x) => `• ${x.t}`).join('\n') : '');
    }
    return null;
  };
})(window.J);
