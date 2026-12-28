/* Jarvis Finanças · comandos de lançamento (texto e voz) e reconhecimento de fala do navegador */
'use strict';
(function (J) {
  const semAcento = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  /* ---- números falados por extenso ("cinquenta e dois" vira 52) ---- */
  const UNID = { zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, catorze: 14, quatorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400, quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600, setecentos: 700, setecentas: 700, oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900 };
  const MOEDA = /^(reais|real|conto|contos|pila|pilas|mil)$/;
  const extensoParaDigitos = (txt) => {
    const tk = txt.split(' '), out = [];
    for (let i = 0; i < tk.length;) {
      const w = semAcento(tk[i]);
      // "3 mil", "1,5 mil"
      if (w === 'mil' && out.length && /^\d[\d.,]*$/.test(out[out.length - 1])) { out[out.length - 1] = String(J.r2(J.numeroBR(out[out.length - 1]) * 1000)); i++; continue; }
      if (!(w in UNID) && w !== 'mil') { out.push(tk[i]); i++; continue; }
      let j = i, total = 0, grupo = 0, ultimo = Infinity, palavras = [];
      /* "vinte e cinco" junta (5 < 20); "cinco e noventa" não junta: são reais e centavos */
      while (j < tk.length) {
        const x = semAcento(tk[j]);
        if (x in UNID && (!palavras.length || UNID[x] < ultimo)) { grupo += UNID[x]; ultimo = UNID[x] < 10 ? 1 : UNID[x] < 100 ? 10 : 100; palavras.push(x); j++; }
        else if (x === 'mil' && palavras[palavras.length - 1] !== 'mil') { total += (grupo || 1) * 1000; grupo = 0; ultimo = 1000; palavras.push(x); j++; }
        else if (x === 'e' && j + 1 < tk.length && palavras.length && ((semAcento(tk[j + 1]) in UNID && UNID[semAcento(tk[j + 1])] < ultimo) || false)) { j++; }
        else break;
      }
      const prox = j < tk.length ? semAcento(tk[j]) : '';
      // "um lanche", "uma pizza": artigo, não número
      if (palavras.every((p) => p === 'um' || p === 'uma') && !MOEDA.test(prox)) { out.push(tk[i]); i++; continue; }
      out.push(String(total + grupo)); i = j;
    }
    return out.join(' ');
  };

  /* "1.500" = mil e quinhentos; "10,00" e "10.5" = decimais */
  J.numeroBR = (s) => {
    s = String(s).replace(/\s/g, '');
    let n;
    if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) n = parseFloat(s.replace(/\./g, '').replace(',', '.'));
    else if (s.indexOf(',') >= 0) n = parseFloat(s.replace(/\./g, '').replace(',', '.'));
    else if (/^\d+\.\d{1,2}$/.test(s)) n = parseFloat(s);
    else n = parseFloat(s.replace(/\./g, ''));
    return isNaN(n) ? 0 : Math.round(n * 100) / 100;
  };

  const CAT_NOMES = [
    ['alimentacao', /\b(?:(?:na|em|de|da|com) )?(?:categoria )?(?:alimentacao|alimentacoes)\b/], ['moradia', /\b(?:(?:na|em|de|da|com) )?(?:categoria )?moradias?\b/],
    ['transporte', /\b(?:(?:no|na|em|de|com) )?(?:categoria )?transportes?\b/], ['saude', /\b(?:(?:na|em|de|da|com) )?(?:categoria )?saudes?\b/],
    ['lazer', /\b(?:(?:no|na|em|de|com) )?(?:categoria )?lazer(?:es)?\b/], ['educacao', /\b(?:(?:na|em|de|da|com) )?(?:categoria )?(?:educacao|educacoes)\b/],
    ['assinaturas', /\b(?:(?:na|nas|em|de|com) )?(?:categoria )?assinaturas?\b/], ['outros', /\b(?:(?:na|em|de) )?categoria outros\b|\b(?:em|de) outros\b/]
  ];
  const CMD = /\b(adicionar|adicione|adiciona|adicionei|lancar|lanca|lance|lancei|registrar|registra|registre|anotar|anota|anote|incluir|inclui|inclua|colocar|coloca|coloque|botar|bota|bote|poe|ponha|cadastrar|cadastra|cadastre|marcar|marca|marque|salvar|salva|salve|criar|cria|crie|inserir|insere|insira|nova|novo)\b/;
  const NOME_REC = /\b(receitas?|entradas?|recebimentos?|ganhos?|rendas?)\b/;
  const NOME_DESP = /\b(gastos?|despesas?|saidas?|compras?|pagamentos?|contas? de)\b/;
  const VERBO_REC = /\b(recebi|recebemos|ganhei|ganhamos|entrou|entraram|caiu|cairam|depositaram|recebido)\b/;
  const VERBO_DESP = /\b(gastei|gastamos|gastou|gastaram|gastar|pagou|comprou|paguei|pagamos|pagar|comprei|compramos|comprar|torrei|saiu|sairam)\b/;
  const DICA_REC = /\b(salario|freela|freelance|renda|rendimentos?|dividendos?|juros|decimo terceiro|13o|ferias|pro labore|reembolso)\b/;
  const PERGUNTA = /^(quanto|quantos|quantas|qual|quais|como|onde|quando|posso|devo|da pra|compar|o que|sera|me diga|mostra|mostre|me mostra|lista|liste|resumo)/;
  const LIGA = '(?:de|do|da|dos|das|no|na|nos|nas|em|com|pro|pra|para|pelo|pela|o|a|os|as|e|eu|ai|la|aqui|um|uma|uns|umas|valor|categoria|reais|real|conto|contos|pila|pilas|pratas|r\\$)';
  const MESES_N = { janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
  const somaDias = (iso, n) => { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${J.pad(d.getMonth() + 1)}-${J.pad(d.getDate())}`; };

  /* Data dita na frase: "ontem", "anteontem", "dia 10", "dia 5 de novembro", "10/12" */
  const extrairData = (s) => {
    const m = J.ui.mes, base = J.HOJE;
    let r = s.match(/\b(anteontem|antes de ontem)\b/); if (r) return { data: somaDias(base, -2), s: s.replace(r[0], ' ') };
    r = s.match(/\bontem\b/); if (r) return { data: somaDias(base, -1), s: s.replace(r[0], ' ') };
    r = s.match(/\b(?:(?:no|em) )?dia (\d{1,2})(?: (?:de )?(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro))?\b/);
    if (r) { const mm = r[2] ? `${m.slice(0, 4)}-${J.pad(MESES_N[r[2]])}` : m; return { data: J.dataNoMes(mm, +r[1]), s: s.replace(r[0], ' ') }; }
    r = s.match(/\b(?:(?:no|em) )?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
    if (r && +r[2] >= 1 && +r[2] <= 12) { const ano = r[3] ? (r[3].length === 2 ? '20' + r[3] : r[3]) : m.slice(0, 4); return { data: J.dataNoMes(`${ano}-${J.pad(+r[2])}`, +r[1]), s: s.replace(r[0], ' ') }; }
    s = s.replace(/\bhoje\b/, ' ');
    return { data: null, s };
  };

  /* Conta ou forma de pagamento: "no pix", "no cartão", "no débito", "em dinheiro", "no Nubank" */
  const extrairPag = (s) => {
    const nomes = J.dados.contas.map((c) => c.nome).concat(J.dados.cartoes.map((c) => c.nome)).concat(['Santander', 'Bradesco', 'Nubank', 'Itaú', 'Banco do Brasil', 'Caixa', 'Inter'])
      .sort((a, b) => b.length - a.length);
    for (let i = 0; i < nomes.length; i++) {
      const n = semAcento(nomes[i].toLowerCase()).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); if (!n) continue;
      const re = new RegExp(`\\b(?:no|na|pelo|pela|via|com o|com a|do|da) (?:cartao (?:do |da )?)?${n.replace(/^cartao /, '(?:cartao )?')}\\b`), r = s.match(re);
      if (r) return { pag: nomes[i], s: s.replace(r[0], ' ') };
    }
    const fixos = [[/\b(?:(?:no|via|pelo|por|com|de|em) )?pix\b/, 'Pix'], [/\b(?:(?:em|no|com) )?(?:dinheiro|especie)\b/, 'Dinheiro'],
      [/\b(?:(?:no|com o|pelo|em) )?(?:cartao de debito|debito)\b/, 'Cartão de débito'], [/\b(?:(?:no|com o|pelo|em) )?(?:cartao de credito|cartao|credito)\b/, 'Cartão de crédito'],
      [/\b(?:(?:no|com o|pelo) )?(?:vale refeicao|vale-refeicao|vr)\b/, 'Vale-refeição']];
    for (let i = 0; i < fixos.length; i++) { const r = s.match(fixos[i][0]); if (r) return { pag: fixos[i][1], s: s.replace(r[0], ' ') }; }
    return { pag: null, s };
  };
  const eCartao = (pag) => pag === 'Cartão de crédito' || J.dados.cartoes.some((c) => c.nome === pag);

  /* Valor: prefere o número marcado como dinheiro ("R$ 30", "30 reais"); senão o primeiro número */
  const extrairValor = (s) => {
    const cent = '(?:\\s*e\\s*(\\d{1,2})(?:\\s*centavos?)?)?';
    const centSo = '(?:\\s*e\\s*(?:(\\d{1,2})\\s*centavos?|(\\d{2})\\b(?!\\s*(?:reais|real|mil))))?';
    const cands = [
      new RegExp(`r\\$\\s*(\\d[\\d.,]*)(?:\\s*(?:reais|real))?${cent}`),
      new RegExp(`(\\d[\\d.,]*)\\s*(?:reais|real|conto|contos|pila|pilas|pratas|r\\$)(?![a-z])${cent}`)
    ].map((re) => s.match(re)).filter(Boolean).sort((a, b) => a.index - b.index);
    let r = cands[0], v;
    if (r) v = J.numeroBR(r[1]) + (r[2] ? parseInt(r[2], 10) / 100 : 0);
    else if ((r = s.match(/(\d+)\s*centavos?\b/))) v = parseInt(r[1], 10) / 100;
    else if ((r = s.match(new RegExp(`(\\d[\\d.,]*)${centSo}`)))) v = J.numeroBR(r[1]) + ((r[2] || r[3]) ? parseInt(r[2] || r[3], 10) / 100 : 0);
    if (!r) return null;
    return { valor: J.r2(v), s: s.slice(0, r.index) + ' ' + s.slice(r.index + r[0].length) };
  };

  /* Entende um pedido de lançamento. Devolve { tipo, valor, desc, cat | tipoRec, data, pag } ou null se não for lançamento. */
  J.interpretar = (fala) => {
    let t = String(fala || '').replace(/(\d)\s*,\s*(\d)/g, '$1\u0001$2').replace(/(\d)\s*\.\s*(\d)/g, '$1\u0002$2');
    t = t.replace(/[,;:!?¿¡"“”()]+/g, ' ').replace(/\.(\s|$)/g, ' ').replace(/\u0001/g, ',').replace(/\u0002/g, '.');
    t = t.toLowerCase().replace(/(^|\s)[-–—]+(?=\s|$)/g, ' ').replace(/(\d)\s*r\s*\$/g, '$1 reais ').replace(/\br\s*\$\s*/g, 'r$').replace(/\brs\s*(?=\d)/g, 'r$').replace(/(^|\s)\$\s*(?=\d)/g, '$1r$')
      .replace(/\s+/g, ' ').trim().replace(/^((ok|ei|oi|ola|fala|alo|e ai|hey) )?jarvis\b\s*/, '').replace(/\b(por favor|pra mim|para mim|pfv|pf)\b/g, ' ');
    t = extensoParaDigitos(t).replace(/(\d)\s*k\b/g, '$1 mil');
    t = extensoParaDigitos(t);
    let s = semAcento(t).replace(/\s+/g, ' ').trim();
    if (!s || PERGUNTA.test(s)) return null;

    // receita ou gasto: o que aparecer primeiro
    const pos = (re) => { const m = s.match(re); return m ? m.index : -1; };
    const cmd = CMD.test(s);
    const cands = [[pos(NOME_REC), 'receita'], [pos(NOME_DESP), 'despesa'], [pos(VERBO_REC), 'receita'], [pos(VERBO_DESP), 'despesa']].filter((c) => c[0] >= 0).sort((a, b) => a[0] - b[0]);
    let tipo = cands.length ? cands[0][1] : null;
    if (!tipo && (cmd || /^(r\$\s*)?\d/.test(s))) tipo = DICA_REC.test(s) ? 'receita' : 'despesa';
    if (!tipo) return null;

    const dt = extrairData(s); s = dt.s;
    const pg = extrairPag(s); s = pg.s;
    const vl = extrairValor(s); if (!vl || !(vl.valor > 0)) return null;
    s = vl.s;

    let cat = null;
    if (tipo === 'despesa') for (let i = 0; i < CAT_NOMES.length; i++) { const m = s.match(CAT_NOMES[i][1]); if (m) { cat = CAT_NOMES[i][0]; s = s.replace(m[0], ' '); break; } }

    // descrição: o que sobra, sem o comando, o tipo e as palavras de ligação
    const tira = (re) => { s = s.replace(new RegExp(re.source, 'g'), ' '); };
    [CMD, NOME_REC, NOME_DESP, VERBO_REC, VERBO_DESP].forEach(tira);
    s = s.replace(/\b(agora|centavos?|aqui|ai|mil|acabei de|acabamos de|tive um|tive uma|tivemos um|fiz um|fiz uma|meu|minha|meus|minhas)\b/g, ' ').replace(/^\s*(eu|nos|a gente)\s+/, ' ').replace(/\s+/g, ' ').trim();
    s = s.replace(new RegExp(`\\b(${LIGA}\\s+)+(?=${LIGA}\\s)`, 'g'), '');
    for (let k = 0; k < 4; k++) s = s.replace(new RegExp(`^(${LIGA}\\s+)+`), '').replace(new RegExp(`(\\s+${LIGA})+$`), '').trim();
    if (new RegExp(`^${LIGA}$`).test(s)) s = '';
    // devolve os acentos da fala original quando a palavra existir nela
    const mapa = {}; t.split(' ').forEach((w) => { mapa[semAcento(w)] = w; });
    let desc = s.split(' ').map((w) => mapa[w] || w).join(' ').trim();

    const base = { tipo, valor: vl.valor, data: dt.data, pag: pg.pag };
    if (tipo === 'despesa') {
      if (!cat) cat = J.adivinhaCat(desc || s);
      if (!desc) desc = J.CAT[cat].nome;
      return Object.assign(base, { desc: cap(desc), cat });
    }
    const d = semAcento(desc + ' ' + t);
    const tipoRec = /salario/.test(d) ? 'Salário' : /decimo terceiro|13o/.test(d) ? 'Décimo terceiro' : /vale.?refeicao|\bvr\b/.test(d) ? 'Vale-refeição' : /freela|projeto|servico/.test(d) ? 'Freelance'
      : /rendiment|juros|dividend/.test(d) ? 'Rendimentos' : /aluguel/.test(d) ? 'Aluguel recebido' : /venda|vendi/.test(d) ? 'Vendas' : 'Outros';
    if (!desc) desc = tipoRec !== 'Outros' ? tipoRec : 'Receita';
    return Object.assign(base, { desc: cap(desc), tipoRec });
  };

  /* Grava o lançamento entendido e devolve a resposta do Jarvis */
  J.lancar = (it) => {
    const data = it.data || J.dataPadrao(J.ui.mes), m = data.slice(0, 7), mes = J.mesNome(m).toLowerCase();
    let aviso = '';
    if (m !== J.ui.mes) { J.ui.mes = m; aviso = ` Mostrando ${J.nomeMes(m).toLowerCase()}.`; }
    if (it.tipo === 'despesa') {
      const pag = it.pag || 'Pix', pago = !eCartao(pag);
      const orc = J.comAvisoOrc(it.cat, m, () => J.dados.despesas.push({ id: J.novoId(), desc: it.desc, cat: it.cat, valor: it.valor, data, pag, pago })); J.salvar();
      const tc = J.soma(J.doMes(m).desp.filter((x) => x.cat === it.cat));
      return `Anotado: ${J.fmt(it.valor)} em ${J.CAT[it.cat].nome} (${it.desc}), dia ${J.dia(data)}, ${pago ? 'pago via ' + pag : 'no ' + pag + ', pendente até pagar a fatura'}. Com ${J.CAT[it.cat].nome.toLowerCase()} você já soma ${J.fmt(tc)} em ${mes}.${orc}${aviso}`;
    }
    J.dados.receitas.push({ id: J.novoId(), desc: it.desc, tipo: it.tipoRec, valor: it.valor, recebido: it.valor, data, pag: it.pag || 'Conta corrente' }); J.salvar();
    return `Lancei ${J.fmt(it.valor)} como receita (${it.tipoRec}${it.desc !== it.tipoRec && it.desc !== 'Receita' ? ', ' + it.desc : ''}), dia ${J.dia(data)}. Recebido em ${mes} até agora: ${J.fmt(J.doMes(m).totRec)}.${aviso}`;
  };

  /* ---- voz: Web Speech API do próprio navegador ---- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const UA = navigator.userAgent || '';
  J.vozSuportada = !!SR;
  J.vozAndroid = /Android/i.test(UA);
  J.vozIOS = /iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  /* navegador embutido de outro app (WhatsApp, Instagram, Facebook...) ou WebView: o reconhecimento costuma não funcionar */
  J.vozEmbutido = /; wv\)|FBAN|FBAV|Instagram|WhatsApp|Line\/|GSA\//i.test(UA) || (J.vozIOS && !/Safari\//.test(UA));
  J.vozAtalho = !!(window.navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches));
  /* Web app instalado na tela inicial do iPhone: o Safari não oferece reconhecimento de voz ali (bug do WebKit),
     então o microfone abre o teclado para usar o ditado do próprio iPhone */
  J.vozDitado = (J.vozIOS && J.vozAtalho) || (J.vozEmbutido && !J.vozAndroid);
  const DITADO = 'Enquanto isso, dá para usar o microfone do próprio teclado: toque no campo de texto, aperte o microfone do teclado, fale e envie.';
  const ERROS = {
    'not-allowed': 'O microfone está bloqueado para este site. Toque no cadeado ao lado do endereço, libere o Microfone e tente de novo.',
    'service-not-allowed': J.vozIOS ? 'O iPhone não liberou o reconhecimento de voz. Ative o Ditado em Ajustes > Geral > Teclado e use o Safari.' : 'O navegador não liberou o reconhecimento de voz. Abra o Jarvis direto no Chrome.',
    'audio-capture': 'O microfone não abriu. Feche outros apps que estejam usando o microfone e tente de novo.',
    'network': 'O reconhecimento de voz precisa de internet. Tente de novo quando estiver conectado.',
    'language-not-supported': 'Este navegador não reconhece fala em português.'
  };
  let rec = null, timer = null, parar = null;
  /* onde a voz escreve: no painel de lançamento rápido, se estiver aberto, ou no chat */
  const rapido = () => !!(J.ui.modal && J.ui.modal.rapido);
  J.campoVoz = () => document.querySelector(rapido() ? '.rapido .ask input' : '.chat .ask input');
  let descartar = false;
  J.vozAbortar = () => { if (rec && parar) { descartar = true; parar(); } };
  const status = (txt) => { const el = document.querySelector((rapido() ? '.rapido ' : '') + '.voz-status'); if (el) el.textContent = txt; };

  J.vozOuvir = () => {
    if (J.vozDitado || !SR) {
      const inp = J.campoVoz();
      if (inp) { inp.placeholder = 'Toque no microfone do teclado e fale'; inp.focus(); J.toast('Use o microfone do teclado: fale o lançamento e toque em enviar. Eu mostro o que entendi antes de salvar.'); return; }
    }
    if (!SR) { J.toast('Este navegador não tem reconhecimento de voz. Abra o Jarvis no Chrome, no Edge ou no Safari. ' + DITADO); return; }
    if (rec) { if (parar) parar(); return; }
    const r = new SR();
    /* No Android o modo contínuo repete frases; lá o próprio Chrome encerra quando você para de falar */
    const continuo = !J.vozAndroid;
    r.lang = 'pt-BR'; r.interimResults = true; r.continuous = continuo; r.maxAlternatives = 1;
    let finais = [], parcial = '', erro = null, abriu = false, falou = false, terminou = false;
    const texto = () => (finais.join(' ') + ' ' + parcial).replace(/\s+/g, ' ').trim();
    const reiniciaTimer = (ms) => { clearTimeout(timer); timer = setTimeout(() => { if (parar) parar(); }, ms); };
    parar = () => { clearTimeout(timer); try { r.stop(); } catch (e) { /* já parou */ } setTimeout(() => { if (!terminou) { try { r.abort(); } catch (e) { /* ignora */ } fim(); } }, 1500); };
    r.onaudiostart = () => { abriu = true; status('Ouvindo… pode falar. Toque no microfone de novo para terminar.'); reiniciaTimer(9000); };
    r.onspeechstart = () => { falou = true; };
    r.onresult = (e) => {
      falou = true; finais = []; parcial = '';
      for (let i = 0; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) finais.push(t); else parcial += t; }
      const inp = J.campoVoz(); if (inp) inp.value = texto();
      status('Entendendo: "' + texto() + '"');
      reiniciaTimer(continuo ? 2200 : 6000); /* depois de uma pausa na fala, encerra sozinho */
    };
    r.onerror = (e) => { erro = e.error; };
    const fim = () => {
      if (terminou) return; terminou = true;
      clearTimeout(timer); rec = null; parar = null; J.ui.ouvindo = false;
      const txt = texto();
      J.ui.vozErro = '';
      if (descartar) { descartar = false; J.render(); return; }
      if (txt) J.ouvido(txt);
      else {
        let msg;
        if (erro && ERROS[erro]) msg = ERROS[erro];
        else if (J.vozEmbutido) msg = 'O microfone não funciona dentro de outro app (WhatsApp, Instagram…). Abra o link do Jarvis direto no ' + (J.vozIOS ? 'Safari' : 'Chrome') + '.';
        else if (!abriu) msg = 'O microfone não chegou a abrir' + (erro ? ` (${erro})` : '') + '. Verifique se o site tem permissão de microfone' + (J.vozAtalho ? ' ou abra pelo navegador em vez do atalho da tela inicial' : '') + '.';
        else msg = falou ? 'Ouvi sua voz, mas não consegui transcrever. Tente de novo falando um pouco mais devagar.' : 'Não ouvi nada. Toque no microfone uma vez (sem segurar), espere aparecer "Ouvindo" e fale.';
        J.ui.vozErro = msg + ' ' + DITADO;
        J.toast(msg);
      }
      J.render();
    };
    r.onend = fim;
    try { r.start(); } catch (er) { rec = null; parar = null; J.toast('Não consegui ligar o microfone. Tente de novo.'); return; }
    rec = r; J.ui.ouvindo = true; J.ui.pendente = null; J.ui.vozErro = '';
    if (!rapido() && J.ui.tab !== 'jarvis') J.ui.tab = 'jarvis';
    J.render();
    status('Ligando o microfone…');
    reiniciaTimer(9000);
  };

  /* O que foi falado: lançamento pede confirmação; pergunta é respondida na hora */
  J.ouvido = (txt) => {
    const it = J.interpretar(txt);
    if (it) { J.ui.chat.push({ me: true, voz: true, txt }); J.ui.pendente = Object.assign(it, { fala: txt }); }
    else { J.conversar(txt); const c = J.ui.chat[J.ui.chat.length - 2]; if (c) c.voz = true; }
    if (J.ui.chat.length > 40) J.ui.chat = J.ui.chat.slice(-40);
    if (!it && rapido()) { J.ui.modal = null; J.ui.tab = 'jarvis'; } /* era uma pergunta: a resposta está no chat */
  };

  J.vozConfirmar = () => { const p = J.ui.pendente; if (!p) return; J.ui.pendente = null; J.ui.chat.push({ me: false, txt: J.lancar(p) }); };
  J.vozCancelar = () => { if (!J.ui.pendente) return; J.ui.pendente = null; J.ui.chat.push({ me: false, txt: 'Cancelado. Nada foi lançado.' }); };

  /* Cartão de confirmação dentro da conversa */
  J.cartaoPendente = () => {
    const p = J.ui.pendente; if (!p) return '';
    const desp = p.tipo === 'despesa', m = J.ui.mes;
    const sel = desp
      ? `<select data-pend="cat" aria-label="Categoria">${J.opts(J.CATS, p.cat)}</select>`
      : `<select data-pend="tipoRec" aria-label="Tipo de receita">${J.opts(J.TIPOS_REC, p.tipoRec)}</select>`;
    return `<div class="bub conf" role="group" aria-label="Confirmar lançamento por voz">
      <b>${desp ? 'Lançar este gasto?' : 'Lançar esta receita?'}</b>
      <dl class="conf-l"><dt>Valor</dt><dd class="num ${desp ? 'neg' : 'pos'}">${J.fmtReal(p.valor)}</dd><dt>Descrição</dt><dd>${J.esc(p.desc)}</dd>
        <dt>${desp ? 'Categoria' : 'Tipo'}</dt><dd>${sel}</dd>
        <dt>Data</dt><dd><input type="date" data-pend="data" value="${p.data || J.dataPadrao(m)}" aria-label="Data"></dd>
        <dt>${desp ? 'Pago com' : 'Entrou em'}</dt><dd><select data-pend="pag" aria-label="Conta ou forma de pagamento">${J.opts(J.nomesContas(), p.pag || (desp ? 'Pix' : 'Conta corrente'))}</select>${desp && eCartao(p.pag || 'Pix') ? '<small class="muted"> fica pendente até pagar a fatura</small>' : ''}</dd></dl>
      <div class="conf-a"><button class="btn sm" data-act="vozok">${J.svg('check', 16, 2.4)} Lançar</button><button class="btn sm ghost" data-act="vozcorrigir">Corrigir texto</button><button class="btn sm ghost" data-act="vozcancel">Cancelar</button></div></div>`;
  };
})(window.J);
