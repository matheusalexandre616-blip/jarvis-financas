/* Jarvis Finanças · Assistente Jarvis (regras locais sobre os seus lançamentos) e Configurações */
'use strict';
(function (J) {
  J.views = J.views || {};

  const CHAVES = [
    ['alimentacao', /mercado|supermerc|ifood|delivery|restaurante|lanche|padaria|almo[cç]o|jantar|comida|a[cç]ougue|feira|caf[eé]|pizza|p[aã]o|p[aã]es|a[cç]a[ií]|sorvete|hamb[uú]rguer|sushi|marmita|salgado|pastel|churrasco|carne|fruta|verdura|hortifr|sacol[aã]o|refei[cç][aã]o|bebida|refrigerante|doce|bolo/],
    ['transporte', /uber|\b99\b|gasolina|combust|etanol|[aá]lcool|diesel|posto|[oô]nibus|metr[oô]|trem|t[aá]xi|passagem|bilhete|estacionamento|ped[aá]gio|carro|moto|oficina|pneu|ipva|licenciamento/],
    ['saude', /farm[aá]cia|drogaria|rem[eé]dio|m[eé]dico|consulta|dentista|exame|academia|hospital|plano de sa|psic[oó]log|terapia|vacina|[oó]tica|[oó]culos/],
    ['lazer', /cinema|\bbar\b|show|viagem|passeio|jogo|festa|ingresso|cerveja|balada/],
    ['educacao', /curso|livro|escola|faculdade|mensalidade|material/],
    ['assinaturas', /netflix|spotify|assinatura|streaming|prime|disney|youtube|icloud/],
    ['moradia', /aluguel|\bluz\b|energia|[aá]gua|\bg[aá]s\b|internet|condom[ií]nio|iptu|casa/]
  ];
  J.adivinhaCat = (t) => { t = t.toLowerCase(); for (let i = 0; i < CHAVES.length; i++) if (CHAVES[i][1].test(t)) return CHAVES[i][0]; return 'outros'; };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  J.responder = (q) => {
    const t = q.toLowerCase().trim(), m = J.ui.mes, k = J.doMes(m), ant = J.doMes(J.addMeses(m, -1)), mes = J.mesNome(m).toLowerCase();
    const it = J.interpretar(q);
    if (it) return J.lancar(it);
    if (/^\s*(jarvis\s*)?(adicion|lan[cç]|registr|anot|inclu)/.test(t) || /(gastei|paguei|comprei|recebi|ganhei)\s/.test(t) && !/quanto/.test(t)) return 'Não entendi o valor. Tente assim: "adicionar gasto, 30 reais delivery alimentação" ou "recebi 500 de freela".';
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

  J.conversar = (q) => {
    q = String(q || '').trim(); if (!q) return;
    /* lançamento (digitado, ditado pelo teclado ou falado) sempre passa pelo cartão de confirmação */
    const it = J.interpretar(q);
    if (it) { J.ui.chat.push({ me: true, txt: q }); J.ui.pendente = Object.assign(it, { fala: q }); }
    else J.ui.chat.push({ me: true, txt: q }, { me: false, txt: J.responder(q) });
    if (J.ui.chat.length > 40) J.ui.chat = J.ui.chat.slice(-40);
  };

  J.views.jarvis = () => {
    const m = J.ui.mes, ins = J.insights(m), al = J.alertas(m);
    const msgs = (J.ui.chat.length ? J.ui.chat : [{ me: false, txt: `Olá${J.dados.config.nome ? ', ' + J.dados.config.nome.split(' ')[0] : ''}! Eu leio só os seus lançamentos: não invento números, e o que for estimativa eu aviso. Pergunte algo ou me conte um gasto.` }])
      .map((c) => `<div class="bub${c.me ? ' me' : ''}">${c.voz ? `<span class="bub-voz" title="Falado">${J.svg('mic', 14, 2)}</span>` : ''}${J.esc(c.txt).replace(/\n/g, '<br>')}</div>`).join('') + (J.ui.modal && J.ui.modal.rapido ? '' : J.cartaoPendente());
    const sugs = ['Quanto posso gastar por dia?', 'Raio-X do mês', 'Quanto sobrou?', 'Compare com o mês passado', 'O que falta pagar?', 'Onde gastei mais?', 'Posso gastar 300?', 'Minhas dívidas'];
    return `<div class="grid g2 g-side jv">
      <section class="card chat"><header class="card-h"><h2><span class="ai-dot"></span>Converse com o Jarvis</h2><span class="muted sm">${J.nomeMes(m)}</span></header>
        <div class="msgs" id="msgs" aria-live="polite">${msgs}</div>
        <div class="sugs">${sugs.map((s) => `<button data-act="ask" data-q="${J.esc(s)}">${J.esc(s)}</button>`).join('')}</div>
        <form class="ask" data-form="chat" autocomplete="off"><input name="q" placeholder="${J.ui.ouvindo ? 'Ouvindo… pode falar' : 'Ex.: gastei 45 no mercado'}" aria-label="Mensagem para o Jarvis"><button type="button" class="mic${J.ui.ouvindo ? ' on' : ''}${J.vozSuportada ? '' : ' off'}" data-act="voz" aria-pressed="${!!J.ui.ouvindo}" aria-label="${J.ui.ouvindo ? 'Parar de ouvir' : 'Falar com o Jarvis'}" title="${J.vozSuportada ? (J.ui.ouvindo ? 'Parar de ouvir' : 'Falar com o Jarvis') : 'Este navegador não tem reconhecimento de voz'}">${J.svg('mic', 20, 2)}</button><button type="submit" aria-label="Enviar">${J.svg('send', 18, 2.2)}</button></form>
        ${J.ui.ouvindo ? `<p class="voz-status" role="status" aria-live="polite">Ligando o microfone…</p>` : ''}
        <p class="voz-dica muted sm">${J.svg('mic', 13, 2)}<span>${J.ui.vozErro ? `<b class="voz-erro">${J.esc(J.ui.vozErro)}</b>`
          : !J.vozSuportada ? 'Comando de voz indisponível neste navegador. Abra o Jarvis no Chrome, no Edge ou no Safari, ou use o microfone do próprio teclado para ditar no campo de texto.'
          : J.vozDitado ? 'No atalho da tela inicial do iPhone o Safari não libera o reconhecimento de voz. Toque no microfone daqui, depois no microfone do teclado, fale, por exemplo: <i>"Jarvis, adicionar gasto, 30 reais delivery alimentação"</i>, e envie. Eu mostro o que entendi antes de salvar.'
          : J.vozEmbutido ? `Parece que o Jarvis foi aberto dentro de outro app. Para o microfone funcionar, abra o link direto no ${J.vozIOS ? 'Safari' : 'Chrome'}.`
          : 'Toque no microfone uma vez (sem segurar), fale, por exemplo: <i>"Jarvis, adicionar gasto, 30 reais delivery alimentação"</i>, e toque de novo ou faça uma pausa. Antes de salvar eu mostro o que entendi.'}</span></p></section>
      <div class="stack">
        ${J.secao('Leitura do mês', ins.length ? `<ul class="ins">${ins.map((i) => `<li><span class="ins-ic">${J.svg(i.ic, 16)}</span><div><b>${J.esc(i.t)}</b><p>${J.esc(i.d)}</p></div></li>`).join('')}</ul>` : J.vazioBox('Lance movimentações para o Jarvis analisar.'))}
        ${J.secao('Alertas', al.length ? al.map((a) => `<button class="notif-i ${a.tipo}" data-act="tab" data-tab="${a.ir}"><span class="ni-ic">${J.svg(a.ic, 16)}</span><span><b>${J.esc(a.t)}</b><small>${J.esc(a.d)}</small></span></button>`).join('') : '<p class="muted pad-s">Nada pedindo atenção agora.</p>')}
      </div></div>
      ${J.secao(`Raio-X do analista · ${J.nomeMes(m)}`, J.raioX(m))}`;
  };

  /* ---- Configurações ---- */
  J.views.config = () => {
    const c = J.dados.config, D = J.dados;
    const n = D.receitas.length + D.despesas.length + D.fixas.length + D.parcelas.length + D.atrasadas.length;
    let copia = false; try { copia = !!localStorage.getItem('jarvis-financas-copia-antes-v4'); } catch (e) { /* ignora */ }
    return `<div class="grid g2">
      ${J.secao('Perfil', `<form class="form" data-form="perfil" autocomplete="off">${J.campo('Como devo te chamar?', `<input name="nome" value="${J.esc(c.nome)}" placeholder="Seu nome">`, 'full')}<div class="m-act"><button class="btn" type="submit">Salvar</button></div></form>`)}
      ${J.secao('Aparência', `<div class="seg" role="group" aria-label="Tema">${[['auto', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro']].map((o) => `<button class="${c.tema === o[0] ? 'on' : ''}" data-act="tema" data-v="${o[0]}" aria-pressed="${c.tema === o[0]}">${o[1]}</button>`).join('')}</div><p class="muted sm">No automático, o Jarvis acompanha o modo claro ou escuro do seu aparelho.</p>
        <label class="tgl"><input type="checkbox" data-act="ocultar" ${c.ocultar ? 'checked' : ''}><span>Ocultar valores na tela (modo discreto)</span></label>`)}
    </div>
    <div class="grid g2">
      ${J.secao('Conta e nuvem', J.nuvem.painel())}
      ${J.secao('Notificações no celular', J.notif.painel())}
    </div>
    <div class="grid g2">
      ${J.secao('Seus dados', `<p class="muted">${J.nuvem.logado() ? 'Tudo fica salvo neste aparelho e na sua conta na nuvem' : 'Tudo fica salvo só neste navegador'} (${n} lançamentos, ${D.contas.length} contas, ${D.cartoes.length} cartões, ${D.metas.length} metas). Exporte um backup de vez em quando e importe em outro aparelho para continuar de onde parou.${D.config.ultimoBackup ? ` Último backup: ${J.dia(D.config.ultimoBackup)}.` : ' Nenhum backup exportado ainda.'}</p>
        <div class="w-steps"><button class="btn" data-act="backup">${J.svg('download', 18)} Exportar backup</button><button class="btn ghost" data-act="importar">${J.svg('upload', 18)} Importar backup</button></div>
        <h3 class="sub">Exportar para ler ou enviar</h3><div class="w-steps"><button class="btn ghost" data-act="xlsx">${J.svg('chart', 18)} Planilha de ${J.ui.mes.slice(0, 4)} (Excel)</button><button class="btn ghost" data-act="pdf">${J.svg('file', 18)} PDF de ${J.mesNome(J.ui.mes).toLowerCase()}</button><button class="btn ghost" data-act="csv">${J.svg('list', 18)} CSV</button></div>
        <input type="file" id="arquivo" accept=".json,application/json" hidden>`)}
      ${J.secao('Zona de cuidado', `<p class="muted">Apagar tudo remove os lançamentos deste navegador. Exporte um backup antes.</p><div class="w-steps"><button class="btn danger" data-act="zerar">${J.svg('trash', 18)} Apagar todos os dados</button>${copia ? `<button class="btn ghost" data-act="restaurar">Voltar à cópia anterior à versão 4</button>` : ''}</div>`)}
    </div>`;
  };
})(window.J);
