/* Jarvis Finance · Assistente: conversa com a IA quando ela está ligada e, sem ela, regras locais sobre os seus lançamentos */
'use strict';
(function (J) {
  const u = J.ui;

  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  J.responder = (q) => {
    const t = q.toLowerCase().trim(), m = J.ui.mes, k = J.doMes(m), ant = J.doMes(J.addMeses(m, -1)), mes = J.mesNome(m).toLowerCase();
    if (/^\s*(jarvis\s*)?(adicion|lan[cç]|registr|anot|inclu)/.test(t) || /(gastei|paguei|comprei|recebi|ganhei)\s/.test(t) && !/\?|quanto|onde|como|qual|quando|mais/.test(t)) return 'Não entendi o valor. Tente assim: "adicionar gasto, 30 reais delivery alimentação" ou "recebi 500 de freela".';
    if (!k.temDados && !/ajuda|o que voc/.test(t)) return `Ainda não há lançamentos em ${mes}. Comece pelo botão + ou me diga, por exemplo, "recebi 3000 de salário".`;
    const an = J.responderAnalista && J.responderAnalista(t); if (an) return an;
    if (/compar|m[eê]s passado|anterior|subiu|aumentou|caiu|diminuiu/.test(t)) {
      if (!ant.rec.length) return `${J.mesNome(ant.m)} não tem receitas lançadas, então não há base para comparar.`;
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
    if (/assinatura|recorrent|gastos? fixos?|todo m[eê]s/.test(t)) {
      const r = J.recorrentes();
      if (!r.total) return 'Nenhum gasto fixo cadastrado e nenhuma cobrança repetida encontrada.';
      return `Seu total fixo por mês é ${J.fmt(r.total)}${r.assinaturas ? `, sendo ${J.fmt(r.assinaturas)} em assinaturas` : ''}.` + (r.detectadas.length ? `\nParecem fixos, mas ainda não estão cadastrados:\n${r.detectadas.map((x) => `• ${x.desc}: ${J.fmt(x.valor)}`).join('\n')}\nConfirme em Assinaturas e recorrentes.` : '');
    }
    if (/parcel/.test(t)) return k.parc.length ? `Em ${mes} são ${k.parc.length} parcelas, somando ${J.fmt(k.totParc)}. Depois deste mês ainda faltam ${J.fmt(J.comprometimentoFuturo(m))} em parcelas.` : `Nenhuma parcela em ${mes}.`;
    if (/meta/.test(t)) return J.dados.metas.length ? 'Suas metas:\n' + J.dados.metas.map((g) => `• ${g.nome}: ${J.fmt(g.guardado)} de ${J.fmt(g.alvo)} (${J.pct(g.alvo ? g.guardado / g.alvo * 100 : 0)})${J.planoMeta(g).porMes ? `, guardar ${J.fmt(J.planoMeta(g).porMes)} por mês` : ''}`).join('\n') : 'Nenhuma meta criada. Crie uma em Metas financeiras.';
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
    return 'Posso lançar gastos e receitas e responder sobre os seus lançamentos. Experimente (digitando ou pelo microfone):\n• "adicionar gasto, 30 reais delivery alimentação"\n• "adicionar receita 10,00"\n• "gastei 45 no mercado"\n• "recebi 500 de freela"\n• "quanto sobrou?"\n• "compare com o mês passado"\n• "o que falta pagar?"\n• "posso gastar 300?"\n• "quanto posso gastar por dia?"\n• "raio-x do mês"';
  };

  /* Nas regras locais, a resposta também leva o bloco com os números e o caminho para os lançamentos */
  const blocosLocais = (t) => {
    const m = u.mes, F = J.ferramentas, f = (n, x) => { const o = F[n](x || {}); return o.bloco ? [o.bloco] : []; }; t = J.semAcento(t);
    if (/saude|nota/.test(t)) return f('saude_financeira', { mes: m }); if (/futuro|projec|previs|proximos meses|vai sobrar|negativ/.test(t)) return f('futuro', { dias: 90 });
    if (/radar|duplicad|repetid|estranh|anomal|fora do padrao/.test(t)) return f('radar'); if (/compar|mes passado|anterior|subiu|aumentou|caiu/.test(t)) return f('comparar_meses', { mes: m });
    if (/divida|juros/.test(t)) return f('dividas'); if (/fatura|cartao/.test(t)) return f('cartoes', { mes: m }); if (/assinatura|recorrent|fixos/.test(t)) return f('recorrentes'); if (/parcel/.test(t)) return f('parcelamentos'); if (/meta/.test(t)) return f('metas');
    if (/relatorio/.test(t)) return f('gerar_relatorio', { tipo: 'categoria', de: m + '-01', ate: J.dataNoMes(m, 31) }); if (/vence|vencimento|falta pagar|pendente|boleto/.test(t)) return f('vencimentos', { dias: 30 }); if (/orcamento|limite|por dia|posso gastar/.test(t)) return f('orcamento', { mes: m });
    if (/onde|categoria|mais gast|gastei mais/.test(t)) return f('gastos_por', { dimensao: 'categoria', de: m + '-01', ate: J.dataNoMes(m, 31) }); if (/sobr|saldo|resumo|raio/.test(t)) return f('resumo_periodo', { mes: m });
    const c = J.CATS.find((x) => x.id !== 'outros' && t.indexOf(J.semAcento(x.nome)) >= 0); return c ? f('buscar_lancamentos', { categoria: c.id, de: m + '-01', ate: J.dataNoMes(m, 31) }) : [];
  };
  const local = (q) => {
    const t = J.semAcento(q);
    if (/saude|minha nota/.test(t)) { const s = J.saude(u.mes); return s.ok ? `Sua nota é ${s.nota} de 100 (${s.faixa.toLowerCase()}).${s.pesam[0] ? ` O que mais pesa é ${s.pesam[0].nome.toLowerCase()}: ${s.pesam[0].valor}.` : ''}` : 'Ainda não há dados suficientes para a nota. Lance sua renda e suas contas.'; }
    if (/futuro|projec|previs|proximos meses|negativ/.test(t)) { const f = J.futuro(90), e = f.cenarios[1]; return `No cenário esperado, em ${J.dia(f.fim)} o saldo seria ${J.fmt(e.final)} (estimativa).${e.negativo ? ` Atenção: ficaria negativo em ${J.dia(e.negativo.data)}.` : ''}`; }
    if (/radar|duplicad|repetid|estranh|anomal|fora do padrao/.test(t)) { const n = J.radar().length; return n ? `Encontrei ${J.plural(n, 'ponto', 'pontos')} para você conferir. Não mudei nada.` : 'Nada fora do normal nos seus lançamentos.'; }
    if (/relatorio/.test(t)) return 'Aqui está. Dá para abrir, filtrar e exportar.';
    return J.responder(q);
  };

  const empurra = (m) => { u.chat.push(m); if (u.chat.length > 60) u.chat = u.chat.slice(-60); };
  J.conversar = async (q, voz) => {
    q = String(q || '').trim().slice(0, 1000); if (!q || J.ia.ocupada) return;
    u.pendente = null;
    /* lançamento (digitado, ditado ou falado) sempre passa pelo cartão de confirmação */
    const it = J.interpretar(q); empurra({ me: true, txt: q, voz: !!voz });
    if (it) { u.pendente = Object.assign(it, { fala: q }); return; }
    if (!J.ia.ligada()) { empurra({ me: false, txt: local(q), blocos: blocosLocais(q) }); return; }
    J.ia.ocupada = true; J.render();
    try { const r = await J.ia.perguntar(q); if (!r) return; empurra({ me: false, txt: r.txt, blocos: r.blocos, ia: true }); }
    catch (e) { empurra({ me: false, txt: `${e.motivo ? e.message : 'Não consegui falar com a IA agora.'} Respondi com as regras do app:\n${local(q)}`, blocos: blocosLocais(q) }); }
    finally { J.ia.ocupada = false; }
  };
  /* só negrito e quebras de linha; o resto do texto entra escapado */
  const formatar = (t) => J.esc(t).replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/^#{1,4} (.+)$/gm, '<b>$1</b>').replace(/^[-*] /gm, '• ').replace(/\n/g, '<br>');

  const ESTADO = {
    ligada: ['ok', 'IA ligada', ''], verificando: ['neutro', 'Verificando a IA', ''], 'sem-internet': ['neutro', 'Sem internet', 'Sem conexão, respondo com as regras do próprio app.'],
    'sem-login': ['neutro', 'Modo básico', 'Respondo com regras do próprio app. Para conversar com a IA, entre na sua conta em Configurações.'],
    'sem-servidor': ['neutro', 'Modo básico', 'A IA ainda não foi ativada no servidor. Enquanto isso, respondo com regras do próprio app, sem perder nenhum cálculo.'],
    'nao-autorizada': ['neutro', 'Modo básico', 'Sua conta não está na lista liberada para a IA. Respondo com as regras do próprio app.'],
    'sem-permissao': ['aviso', 'Falta sua permissão', '']
  };
  J.ia.estadoTexto = () => ESTADO[J.ia.estado()];
  J.views.jarvis = () => {
    J.ia.verificar(); const m = u.mes, al = J.alertas(m), est = J.ia.estado(), e = ESTADO[est];
    const base = u.chat.length ? u.chat : [{ me: false, txt: `Olá${J.dados.config.nome ? ', ' + J.dados.config.nome.split(' ')[0] : ''}! Eu leio só os seus lançamentos: não invento números, e o que for estimativa eu aviso. Pergunte algo ou me conte um gasto.` }];
    const msgs = base.map((c, i) => `<div class="bub${c.me ? ' me' : ''}">${c.voz ? `<span class="bub-voz" title="Falado">${J.svg('mic', 14, 2)}</span>` : ''}${c.me ? J.esc(c.txt) : formatar(c.txt)}${(c.blocos || []).map((b, j) => J.desenharBloco(b, `${i}.${j}`)).join('')}${c.chave && J.itemDe(c.chave) ? `<button type="button" class="link" data-act="detalhe" data-ch="${c.chave}">Abrir lançamento</button>` : ''}</div>`).join('') + (J.ia.ocupada ? '<div class="bub pensando" role="status"><span class="sr">O Jarvis está pensando</span><i></i><i></i><i></i></div>' : '') + (u.modal && u.modal.nome === 'mais' ? '' : J.cartaoPendente());
    const sugs = ['Onde gastei mais?', 'Quanto posso gastar por dia?', 'O que vence nos próximos dias?', 'Compare com o mês passado', 'Como fica meu saldo nos próximos meses?', 'Tem algo estranho nos gastos?', 'Como está minha saúde financeira?', 'Raio-X do mês'];
    const perm = est === 'sem-permissao' ? `<div class="fx-alert info">${J.svg('spark', 20)}<div><b>Usar a IA nas suas conversas?</b><p>Suas perguntas e só os resultados necessários para respondê-las (valores, datas e nomes de lançamentos) são enviados à Anthropic, empresa da IA Claude, que pode guardá-los por até 30 dias. A IA não altera nada sem você confirmar.</p><div class="w-steps">${J.btn('Permitir', 'iasim', { cls: 'sm' })}${J.btn('Agora não', 'ianaoagora', { cls: 'sm ghost' })}</div></div></div>` : '';
    return `<div class="grid g2 g-side jv">
      <section class="card chat"><header class="card-h"><h2><span class="ai-dot"></span>Assistente</h2><span class="acts">${J.pill(e[1], e[0])}${u.chat.length ? J.icBtn('trash', 'Começar nova conversa', 'chatlimpar') : ''}</span></header>${u.iaDepois ? '' : perm}${e[2] ? `<p class="muted sm">${e[2]}</p>` : ''}
        <div class="msgs" id="msgs" aria-live="polite">${msgs}</div>
        <div class="sugs">${sugs.map((s) => `<button type="button" data-act="ask" data-q="${J.esc(s)}">${J.esc(s)}</button>`).join('')}</div>
        <form class="ask" data-form="chat" autocomplete="off"><input name="q" maxlength="1000" placeholder="${u.ouvindo ? 'Ouvindo… pode falar' : 'Pergunte ou conte um gasto'}" aria-label="Mensagem para o Jarvis"><button type="button" class="mic${u.ouvindo ? ' on' : ''}${J.vozSuportada ? '' : ' off'}" data-act="voz" aria-pressed="${!!u.ouvindo}" aria-label="${u.ouvindo ? 'Parar de ouvir' : 'Falar com o Jarvis'}">${J.svg('mic', 20, 2)}</button><button type="submit" aria-label="Enviar"${J.ia.ocupada ? ' disabled' : ''}>${J.svg('send', 18, 2.2)}</button></form>
        ${u.ouvindo ? '<p class="voz-status" role="status" aria-live="polite">Ligando o microfone…</p>' : ''}
        <p class="voz-dica muted sm">${J.svg('mic', 13, 2)}<span>${u.vozErro ? `<b class="voz-erro">${J.esc(u.vozErro)}</b>`
          : !J.vozSuportada ? 'Comando de voz indisponível neste navegador. Use o microfone do próprio teclado para ditar.'
          : J.vozDitado ? 'No atalho da tela inicial do iPhone, toque no microfone daqui, depois no microfone do teclado, fale e envie. Você confere antes de salvar.'
          : J.vozEmbutido ? `Parece que o Jarvis foi aberto dentro de outro app. Para o microfone funcionar, abra o link no ${J.vozIOS ? 'Safari' : 'Chrome'}.`
          : 'Toque no microfone, fale "gastei 85 reais no supermercado pelo Pix" e faça uma pausa. Você confere antes de salvar.'}</span></p></section>
      <div class="stack">${J.secao('Alertas', al.length ? al.slice(0, 6).map((a) => `<button type="button" class="notif-i ${a.tipo}" data-act="tab" data-tab="${a.ir}"><span class="ni-ic">${J.svg(a.ic, 16)}</span><span><b>${J.esc(a.t)}</b><small>${J.esc(a.d)}</small></span></button>`).join('') : '<p class="muted pad-s">Nada pedindo atenção agora.</p>')}</div></div>
      ${J.secao(`Raio-X · ${J.nomeMes(m)}`, J.raioX(m))}`;
  };
  const perguntar = (q) => { u.vozErro = ''; return J.conversar(q); };
  J.acoes.ask = (b) => { const p = perguntar(b.getAttribute('data-q')); if (u.tab !== 'jarvis') J.ir('jarvis'); return p; };
  J.envios.chat = (g) => perguntar(g('q'));
  J.envios.ask = (g) => { if (!g('q')) return false; const p = perguntar(g('q')); J.ir('jarvis'); return p; };
  J.envios.rapido = (g) => { if (!g('q')) return false; const p = perguntar(g('q')); if (!u.pendente) { u.modal = null; J.ir('jarvis'); } return p; };
  J.acoes.chatlimpar = () => { u.chat = []; u.pendente = null; J.ia.limpar(); };
  J.acoes.iasim = () => { J.dados.config.ia.permitido = true; J.salvar(); }; J.acoes.ianaoagora = () => { u.iaDepois = true; };
})(window.J);
