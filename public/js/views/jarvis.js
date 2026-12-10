/* Jarvis Finanças · Assistente Jarvis (regras locais sobre os seus lançamentos) e Configurações */
'use strict';
(function (J) {
  J.views = J.views || {};

  const CHAVES = [
    ['alimentacao', /mercado|supermerc|ifood|delivery|restaurante|lanche|padaria|almo[cç]o|jantar|comida|a[cç]ougue|feira|caf[eé]|pizza/],
    ['transporte', /uber|\b99\b|gasolina|combust|[oô]nibus|metr[oô]|estacionamento|ped[aá]gio|carro|moto|oficina/],
    ['saude', /farm[aá]cia|rem[eé]dio|m[eé]dico|consulta|dentista|exame|academia|hospital|plano de sa/],
    ['lazer', /cinema|\bbar\b|show|viagem|passeio|jogo|festa|ingresso|cerveja|balada/],
    ['educacao', /curso|livro|escola|faculdade|mensalidade|material/],
    ['assinaturas', /netflix|spotify|assinatura|streaming|prime|disney|youtube|icloud/],
    ['moradia', /aluguel|\bluz\b|energia|[aá]gua|\bg[aá]s\b|internet|condom[ií]nio|iptu|casa/]
  ];
  J.adivinhaCat = (t) => { t = t.toLowerCase(); for (let i = 0; i < CHAVES.length; i++) if (CHAVES[i][1].test(t)) return CHAVES[i][0]; return 'outros'; };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  J.responder = (q) => {
    const t = q.toLowerCase().trim(), m = J.ui.mes, k = J.doMes(m), ant = J.doMes(J.addMeses(m, -1)), mes = J.mesNome(m).toLowerCase();
    let r = t.match(/(gastei|paguei|comprei|gasto de)\s*(?:r\$\s*)?([\d.,]+)\s*(?:reais|conto|pila)?\s*(?:no|na|nos|nas|em|com|de|do|da|pro|pra|para)?\s*(.*)$/);
    if (r) {
      const v = J.parse(r[2]); if (v <= 0) return 'Não entendi o valor. Tente assim: "gastei 45 no mercado".';
      const desc = cap((r[3] || 'Gasto').trim()), cat = J.adivinhaCat(desc);
      J.dados.despesas.push({ id: J.novoId(), desc, cat, valor: v, data: J.dataPadrao(m), pag: 'Pix', pago: true }); J.salvar();
      const tc = J.soma(J.doMes(m).desp.filter((x) => x.cat === cat));
      return `Anotado: ${J.fmt(v)} em ${J.CAT[cat].nome} (${desc}), pago via Pix. Com ${J.CAT[cat].nome.toLowerCase()} você já soma ${J.fmt(tc)} em ${mes}. Dá para trocar conta ou categoria em Lançamentos.`;
    }
    r = t.match(/(recebi|ganhei|entrou|caiu)\s*(?:r\$\s*)?([\d.,]+)\s*(?:reais)?\s*(?:de|do|da|com|no|na)?\s*(.*)$/);
    if (r) {
      const v = J.parse(r[2]); if (v <= 0) return 'Não entendi o valor. Tente assim: "recebi 500 de freela".';
      const desc = cap((r[3] || 'Entrada').trim()), d = desc.toLowerCase();
      const tipo = /sal[aá]rio/.test(d) ? 'Salário' : /freela|projeto|servi/.test(d) ? 'Freelance' : /rendiment|juros|dividend/.test(d) ? 'Rendimentos' : /venda|vendi/.test(d) ? 'Vendas' : 'Outros';
      J.dados.receitas.push({ id: J.novoId(), desc, tipo, valor: v, recebido: v, data: J.dataPadrao(m), pag: 'Conta corrente' }); J.salvar();
      return `Lancei ${J.fmt(v)} como receita (${tipo}). Recebido em ${mes} até agora: ${J.fmt(J.doMes(m).totRec)}.`;
    }
    if (!k.temDados && !/ajuda|o que voc/.test(t)) return `Ainda não há lançamentos em ${mes}. Comece pelo botão + ou me diga, por exemplo, "recebi 3000 de salário".`;
    if (/compar|m[eê]s passado|anterior|subiu|aumentou|caiu|diminuiu/.test(t)) {
      if (!ant.temDados) return `Não há lançamentos em ${J.mesNome(ant.m).toLowerCase()} para comparar.`;
      const c = J.compararCategorias(k, ant).filter((x) => x.dif !== 0).slice(0, 4);
      return `${cap(mes)} x ${J.mesNome(ant.m).toLowerCase()}:\n• Recebido: ${J.fmt(k.totRec)} (antes ${J.fmt(ant.totRec)})\n• Despesas: ${J.fmt(k.totDesp)} (antes ${J.fmt(ant.totDesp)})\n• Saldo: ${J.fmt(k.saldo)} (antes ${J.fmt(ant.saldo)})` + (c.length ? '\nMaiores mudanças por categoria:\n' + c.map((x) => `• ${x.c.nome}: ${x.dif > 0 ? '+' : '−'}${J.fmt(Math.abs(x.dif))}`).join('\n') : '');
    }
    if (/sobr|saldo|quanto (eu )?tenho|como (estou|est[aá])|resumo/.test(t)) {
      let s = `Em ${mes} entraram ${J.fmt(k.totRec)} e as despesas somam ${J.fmt(k.totDesp)} (${J.fmt(k.totFix)} fixos, ${J.fmt(k.totVar)} variáveis e ${J.fmt(k.totParc)} em parcelas). Saldo: ${J.fmt(k.saldo)}.`;
      if (k.aReceber) s += ` Ainda faltam ${J.fmt(k.aReceber)} para receber; se entrarem, o saldo iria para ${J.fmt(k.projetado)} (estimativa).`;
      if (J.dados.contas.length) s += ` Nas contas cadastradas: ${J.fmt(J.saldoTotal(m))}.`;
      return s;
    }
    const pc = t.match(/posso gastar\s*(?:r\$\s*)?([\d.,]+)/);
    if (pc) {
      const v = J.parse(pc[1]), livre = J.r2(k.totRec - k.totDesp);
      if (v <= livre - Math.max(0, k.totRec * 0.1)) return `Pelos seus lançamentos, sim. Depois de todas as despesas do mês (inclusive ${J.fmt(k.totPend)} ainda pendentes) sobram ${J.fmt(livre)}. Gastando ${J.fmt(v)}, ficam ${J.fmt(livre - v)}.`;
      if (v <= livre) return `Dá, mas fica apertado: sobram ${J.fmt(livre)} no mês e ficariam só ${J.fmt(livre - v)}, menos de 10% do que entrou.`;
      return `Melhor não agora. O que sobra em ${mes}, depois das despesas lançadas, é ${J.fmt(livre)}, menos que ${J.fmt(v)}.`;
    }
    if (/d[ií]vida|atrasad|juros/.test(t)) {
      const a = J.dados.atrasadas.filter((x) => !x.pago);
      return a.length ? `Você tem ${a.length} ${a.length === 1 ? 'dívida' : 'dívidas'} em aberto, somando ${J.fmt(a.reduce((s, x) => s + x.valor + x.juros, 0))} com juros:\n` + a.map((x) => `• ${x.desc}: ${J.fmt(x.valor + x.juros)}`).join('\n') : 'Nenhuma dívida em aberto registrada.';
    }
    if (/cart[aã]o|fatura/.test(t)) {
      if (!J.dados.cartoes.length) return 'Nenhum cartão cadastrado. Cadastre em Cartões de crédito para eu acompanhar as faturas.';
      return `Faturas de ${mes}:\n` + J.dados.cartoes.map((c) => { const f = J.fatura(c, m); return `• ${c.nome}: ${J.fmt(f.total)}, vence ${J.dia(f.venc)}${f.paga ? ' (paga)' : ''}`; }).join('\n');
    }
    if (/parcel/.test(t)) return k.parc.length ? `Em ${mes} são ${k.parc.length} parcelas, somando ${J.fmt(k.totParc)}. Depois deste mês ainda faltam ${J.fmt(J.comprometimentoFuturo(m))} em parcelas.` : `Nenhuma parcela em ${mes}.`;
    if (/meta/.test(t)) return J.dados.metas.length ? 'Suas metas:\n' + J.dados.metas.map((g) => `• ${g.nome}: ${J.fmt(g.guardado)} de ${J.fmt(g.alvo)} (${J.pct(g.alvo ? g.guardado / g.alvo * 100 : 0)})`).join('\n') : 'Nenhuma meta criada. Crie uma em Metas financeiras.';
    if (/fix|conta|vence|vencimento|pagar|boleto|pendente/.test(t)) {
      const pen = k.pend;
      if (!pen.length) return `Tudo pago em ${mes}: ${k.desp.length} despesas, somando ${J.fmt(k.totDesp)}.`;
      return `${pen.length === 1 ? 'Falta 1 conta' : `Faltam ${pen.length} contas`}, somando ${J.fmt(k.totPend)}:\n` + pen.slice(0, 10).map((f) => `• ${f.desc}: ${J.fmt(f.valor)} (${J.dia(f.data)})`).join('\n');
    }
    let catQ = null; J.CATS.forEach((c) => { if (t.indexOf(c.nome.toLowerCase().slice(0, 5)) >= 0) catQ = c; });
    if (!catQ && /gastei com|gasto com|gastos com/.test(t)) catQ = J.CAT[J.adivinhaCat(t.split(/com/).pop())];
    if (catQ) { const lc = k.desp.filter((x) => x.cat === catQ.id), o = J.orcamento(catQ.id); return `Com ${catQ.nome.toLowerCase()} foram ${J.fmt(J.soma(lc))} em ${mes}, em ${lc.length} lançamentos.` + (o ? ` O orçamento é ${J.fmt(o)}.` : ''); }
    if (/mais|maior|onde|categoria/.test(t)) { const top = J.porCategoria(k.desp).slice(0, 3); return top.length ? `Onde mais vai seu dinheiro em ${mes}:\n` + top.map((x, i) => `${i + 1}. ${x.c.nome}: ${J.fmt(x.total)} (${J.pct(x.pct)})`).join('\n') : 'Ainda não há despesas neste mês.'; }
    if (/invest|aplicar|guardar|render/.test(t)) return `A sobra de ${mes} é ${J.fmt(Math.max(0, k.saldo))}. Uma divisão comum é começar pela reserva de emergência e só depois renda fixa e variável. Veja as opções e o simulador em Metas financeiras.`;
    return 'Posso lançar gastos e receitas e responder sobre os seus lançamentos. Experimente:\n• "gastei 45 no mercado"\n• "recebi 500 de freela"\n• "quanto sobrou?"\n• "compare com o mês passado"\n• "o que falta pagar?"\n• "posso gastar 300?"';
  };

  J.conversar = (q) => {
    q = String(q || '').trim(); if (!q) return;
    J.ui.chat.push({ me: true, txt: q }, { me: false, txt: J.responder(q) });
    if (J.ui.chat.length > 40) J.ui.chat = J.ui.chat.slice(-40);
  };

  J.views.jarvis = () => {
    const m = J.ui.mes, ins = J.insights(m), al = J.alertas(m);
    const msgs = (J.ui.chat.length ? J.ui.chat : [{ me: false, txt: `Olá${J.dados.config.nome ? ', ' + J.dados.config.nome.split(' ')[0] : ''}! Eu leio só os seus lançamentos: não invento números, e o que for estimativa eu aviso. Pergunte algo ou me conte um gasto.` }])
      .map((c) => `<div class="bub${c.me ? ' me' : ''}">${J.esc(c.txt).replace(/\n/g, '<br>')}</div>`).join('');
    const sugs = ['Quanto sobrou?', 'Compare com o mês passado', 'O que falta pagar?', 'Onde gastei mais?', 'Posso gastar 300?', 'Minhas dívidas'];
    return `<div class="grid g2 g-side jv">
      <section class="card chat"><header class="card-h"><h2><span class="ai-dot"></span>Converse com o Jarvis</h2><span class="muted sm">${J.nomeMes(m)}</span></header>
        <div class="msgs" id="msgs" aria-live="polite">${msgs}</div>
        <div class="sugs">${sugs.map((s) => `<button data-act="ask" data-q="${J.esc(s)}">${J.esc(s)}</button>`).join('')}</div>
        <form class="ask" data-form="chat" autocomplete="off"><input name="q" placeholder="Ex.: gastei 45 no mercado" aria-label="Mensagem para o Jarvis"><button aria-label="Enviar">${J.svg('send', 18, 2.2)}</button></form></section>
      <div class="stack">
        ${J.secao('Leitura do mês', ins.length ? `<ul class="ins">${ins.map((i) => `<li><span class="ins-ic">${J.svg(i.ic, 16)}</span><div><b>${J.esc(i.t)}</b><p>${J.esc(i.d)}</p></div></li>`).join('')}</ul>` : J.vazioBox('Lance movimentações para o Jarvis analisar.'))}
        ${J.secao('Alertas', al.length ? al.map((a) => `<button class="notif-i ${a.tipo}" data-act="tab" data-tab="${a.ir}"><span class="ni-ic">${J.svg(a.ic, 16)}</span><span><b>${J.esc(a.t)}</b><small>${J.esc(a.d)}</small></span></button>`).join('') : '<p class="muted pad-s">Nada pedindo atenção agora.</p>')}
      </div></div>`;
  };

  /* ---- Configurações ---- */
  J.views.config = () => {
    const c = J.dados.config, D = J.dados;
    const n = D.receitas.length + D.despesas.length + D.fixas.length + D.parcelas.length + D.atrasadas.length;
    let copia = false; try { copia = !!localStorage.getItem('jarvis-financas-copia-antes-v4'); } catch (e) { /* ignora */ }
    return `<div class="grid g2">
      ${J.secao('Perfil', `<form class="form" data-form="perfil" autocomplete="off">${J.campo('Como devo te chamar?', `<input name="nome" value="${J.esc(c.nome)}" placeholder="Seu nome">`, 'full')}<div class="m-act"><button class="btn" type="submit">Salvar</button></div></form>`)}
      ${J.secao('Aparência', `<div class="seg" role="group" aria-label="Tema"><button class="${c.tema !== 'claro' ? 'on' : ''}" data-act="tema" data-v="escuro" aria-pressed="${c.tema !== 'claro'}">Escuro</button><button class="${c.tema === 'claro' ? 'on' : ''}" data-act="tema" data-v="claro" aria-pressed="${c.tema === 'claro'}">Claro</button></div>
        <label class="tgl"><input type="checkbox" data-act="ocultar" ${c.ocultar ? 'checked' : ''}><span>Ocultar valores na tela (modo discreto)</span></label>`)}
    </div>
    <div class="grid g2">
      ${J.secao('Seus dados', `<p class="muted">Tudo fica salvo só neste navegador (${n} lançamentos, ${D.contas.length} contas, ${D.cartoes.length} cartões, ${D.metas.length} metas). Exporte um backup de vez em quando e importe em outro aparelho para continuar de onde parou.</p>
        <div class="w-steps"><button class="btn" data-act="backup">${J.svg('download', 18)} Exportar backup</button><button class="btn ghost" data-act="importar">${J.svg('upload', 18)} Importar backup</button><button class="btn ghost" data-act="csv">${J.svg('chart', 18)} Planilha do ano (CSV)</button></div>
        <input type="file" id="arquivo" accept=".json,application/json" hidden>`)}
      ${J.secao('Zona de cuidado', `<p class="muted">Apagar tudo remove os lançamentos deste navegador. Exporte um backup antes.</p><div class="w-steps"><button class="btn danger" data-act="zerar">${J.svg('trash', 18)} Apagar todos os dados</button>${copia ? `<button class="btn ghost" data-act="restaurar">Voltar à cópia anterior à versão 4</button>` : ''}</div>`)}
    </div>`;
  };
})(window.J);
