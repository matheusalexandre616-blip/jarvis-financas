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
      let j = i, total = 0, grupo = 0, palavras = [];
      while (j < tk.length) {
        const x = semAcento(tk[j]);
        if (x in UNID) { grupo += UNID[x]; palavras.push(x); j++; }
        else if (x === 'mil') { total += (grupo || 1) * 1000; grupo = 0; palavras.push(x); j++; }
        else if (x === 'e' && j + 1 < tk.length && (semAcento(tk[j + 1]) in UNID) && palavras.length) { j++; }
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
    ['alimentacao', /\b(alimentacao|alimentacoes)\b/], ['moradia', /\bmoradia\b/], ['transporte', /\btransportes?\b/],
    ['saude', /\bsaude\b/], ['lazer', /\blazer\b/], ['educacao', /\beducacao\b/], ['assinaturas', /\bassinaturas?\b/], ['outros', /\boutros\b/]
  ];
  const CMD = /\b(adicionar|adicione|adiciona|adicionei|lancar|lanca|lance|registrar|registra|registre|anotar|anota|anote|incluir|inclui|inclua|colocar|coloca|coloque|botar|bota|cadastrar|cadastra|nova|novo|inserir|insere|insira)\b/;
  const NOME_REC = /\b(receita|entrada|recebimento|ganho)\b/, NOME_DESP = /\b(gasto|despesa|saida|compra|pagamento)\b/;
  const VERBO_REC = /\b(recebi|ganhei|entrou|caiu)\b/, VERBO_DESP = /\b(gastei|paguei|comprei)\b/;
  const PERGUNTA = /^(quanto|quantos|quantas|qual|quais|como|onde|posso|compar|o que|sera|me diga|mostra|mostre)/;
  const LIGA = '(?:de|do|da|dos|das|no|na|nos|nas|em|com|pro|pra|para|o|a|os|as|e|um|uma|valor|categoria|reais|real|conto|contos|pila|r\\$)';

  /* Entende um pedido de lançamento. Devolve { tipo, valor, desc, cat | tipoRec } ou null se não for lançamento. */
  J.interpretar = (fala) => {
    let t = String(fala || '').replace(/(\d)\s*,\s*(\d)/g, '$1\u0001$2').replace(/(\d)\s*\.\s*(\d)/g, '$1\u0002$2');
    t = t.replace(/[,;:!?¿¡"“”()]+/g, ' ').replace(/\.(\s|$)/g, ' ').replace(/\u0001/g, ',').replace(/\u0002/g, '.');
    t = t.toLowerCase().replace(/\s+/g, ' ').trim().replace(/^(ok |ei |oi |e ai |ola )?jarvis\b\s*/, '');
    t = extensoParaDigitos(t);
    const s = semAcento(t);
    if (!s || PERGUNTA.test(s)) return null;

    // receita ou gasto: o que aparecer primeiro
    const pos = (re) => { const m = s.match(re); return m ? m.index : -1; };
    const cmd = CMD.test(s), pr = cmd ? pos(NOME_REC) : -1, pd = cmd ? pos(NOME_DESP) : -1, vr = pos(VERBO_REC), vd = pos(VERBO_DESP);
    const cands = [[pr, 'receita'], [pd, 'despesa'], [vr, 'receita'], [vd, 'despesa']].filter((c) => c[0] >= 0).sort((a, b) => a[0] - b[0]);
    if (!cands.length) return null;
    const tipo = cands[0][1];

    // valor: "R$ 30", "30 reais e 50 centavos", "10,00", "1.500", "3 mil"
    const reValor = /(?:r\$\s*)?(\d[\d.,]*)(?:\s*(?:reais|real|conto|contos|pila|pilas)\b)?(?:\s*e\s*(\d{1,2})\s*centavos?\b)?/;
    const mv = s.match(reValor);
    if (!mv) return null;
    let valor = J.numeroBR(mv[1]);
    if (mv[2]) valor += parseInt(mv[2], 10) / 100;
    valor = J.r2(valor);
    if (!(valor > 0)) return null;

    // categoria dita pelo nome ("alimentação", "na categoria transporte")
    let cat = null, resto = s.slice(0, mv.index) + ' ' + s.slice(mv.index + mv[0].length);
    if (tipo === 'despesa') {
      for (let i = 0; i < CAT_NOMES.length; i++) {
        const m = resto.match(CAT_NOMES[i][1]);
        if (m) { cat = CAT_NOMES[i][0]; resto = resto.slice(0, m.index).replace(/(\s(na |em |de |da |com )?categoria\s*)$/, ' ') + ' ' + resto.slice(m.index + m[0].length); break; }
      }
    }
    // descrição: o que sobra, sem o comando, o tipo e as palavras de ligação
    resto = resto.replace(CMD, ' ').replace(tipo === 'receita' ? NOME_REC : NOME_DESP, ' ').replace(tipo === 'receita' ? VERBO_REC : VERBO_DESP, ' ')
      .replace(/\b(por favor|pra mim|para mim|hoje|agora|centavos?)\b/g, ' ').replace(/\s+/g, ' ').trim();
    for (let k = 0; k < 3; k++) resto = (' ' + resto + ' ').replace(new RegExp(`^\\s*(${LIGA}\\s+)+`), '').replace(new RegExp(`(\\s+${LIGA})+\\s*$`), '').trim();
    if (new RegExp(`^${LIGA}$`).test(resto)) resto = '';
    // devolve os acentos da fala original quando a palavra existir nela
    const original = t.split(' '), mapa = {}; original.forEach((w) => { mapa[semAcento(w)] = w; });
    let desc = resto.split(' ').map((w) => mapa[w] || w).join(' ').trim();

    if (tipo === 'despesa') {
      if (!cat) cat = J.adivinhaCat(desc || s);
      if (!desc) desc = J.CAT[cat].nome;
      return { tipo, valor, desc: cap(desc), cat };
    }
    const d = semAcento(desc + ' ' + s);
    const tipoRec = /salario/.test(d) ? 'Salário' : /decimo terceiro|13o/.test(d) ? 'Décimo terceiro' : /vale.?refeicao|\bvr\b/.test(d) ? 'Vale-refeição' : /freela|projeto|servico/.test(d) ? 'Freelance'
      : /rendiment|juros|dividend/.test(d) ? 'Rendimentos' : /aluguel/.test(d) ? 'Aluguel recebido' : /venda|vendi/.test(d) ? 'Vendas' : 'Outros';
    if (!desc) desc = tipoRec !== 'Outros' ? tipoRec : 'Receita';
    return { tipo, valor, desc: cap(desc), tipoRec };
  };

  /* Grava o lançamento entendido e devolve a resposta do Jarvis */
  J.lancar = (it) => {
    const m = J.ui.mes, mes = J.mesNome(m).toLowerCase();
    if (it.tipo === 'despesa') {
      J.dados.despesas.push({ id: J.novoId(), desc: it.desc, cat: it.cat, valor: it.valor, data: J.dataPadrao(m), pag: 'Pix', pago: true }); J.salvar();
      const tc = J.soma(J.doMes(m).desp.filter((x) => x.cat === it.cat));
      return `Anotado: ${J.fmt(it.valor)} em ${J.CAT[it.cat].nome} (${it.desc}), pago via Pix. Com ${J.CAT[it.cat].nome.toLowerCase()} você já soma ${J.fmt(tc)} em ${mes}. Dá para trocar conta ou categoria em Lançamentos.`;
    }
    J.dados.receitas.push({ id: J.novoId(), desc: it.desc, tipo: it.tipoRec, valor: it.valor, recebido: it.valor, data: J.dataPadrao(m), pag: 'Conta corrente' }); J.salvar();
    return `Lancei ${J.fmt(it.valor)} como receita (${it.tipoRec}${it.desc !== it.tipoRec && it.desc !== 'Receita' ? ', ' + it.desc : ''}). Recebido em ${mes} até agora: ${J.fmt(J.doMes(m).totRec)}.`;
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
  const status = (txt) => { const el = document.querySelector('.voz-status'); if (el) el.textContent = txt; };

  J.vozOuvir = () => {
    if (J.vozDitado || !SR) {
      const inp = document.querySelector('.chat .ask input');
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
      const inp = document.querySelector('.chat .ask input'); if (inp) inp.value = texto();
      status('Entendendo: "' + texto() + '"');
      reiniciaTimer(continuo ? 2200 : 6000); /* depois de uma pausa na fala, encerra sozinho */
    };
    r.onerror = (e) => { erro = e.error; };
    const fim = () => {
      if (terminou) return; terminou = true;
      clearTimeout(timer); rec = null; parar = null; J.ui.ouvindo = false;
      const txt = texto();
      J.ui.vozErro = '';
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
    if (J.ui.tab !== 'jarvis') J.ui.tab = 'jarvis';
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
        <dt>Data</dt><dd>${J.dia(J.dataPadrao(m))} · ${desp ? 'pago via Pix' : 'recebido na conta corrente'}</dd></dl>
      <div class="conf-a"><button class="btn sm" data-act="vozok">${J.svg('check', 16, 2.4)} Lançar</button><button class="btn sm ghost" data-act="vozcorrigir">Corrigir texto</button><button class="btn sm ghost" data-act="vozcancel">Cancelar</button></div></div>`;
  };
})(window.J);
