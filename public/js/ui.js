/* Jarvis Finance · estrutura da tela, navegação e componentes */
'use strict';
(function (J) {
  J.FILTRO = () => ({ q: '', tipo: '', cat: '', conta: '', forma: '', ident: '', status: '', per: 'mes', de: '', ate: '', min: '', max: '', chaves: null, rotulo: '', pag: 1 });
  J.ui = { tab: 'visao', mes: J.MES_ATUAL, per: J.dados.config.periodo || 'mes', meses: +J.dados.config.meses || 6, modal: null, sheet: false, animar: true, filtro: J.FILTRO(), chat: [], busca: '' };
  /* registros que cada tela preenche: cliques, formulários, janelas, telas, digitação e seletores */
  J.acoes = {}; J.envios = {}; J.modais = {}; J.views = {}; J.digitou = {}; J.escolheu = {};

  /* [aba, nome, ícone, outras palavras para a busca] */
  J.SECOES = [
    { grupo: 'Geral', itens: [['visao', 'Início', 'home', 'visão geral painel dashboard'], ['lancamentos', 'Extrato', 'list', 'lançamentos movimentações transferências'], ['calendario', 'Calendário', 'calendar', 'agenda vencimentos'], ['receitas', 'Receitas', 'down', 'salário entradas'], ['despesas', 'Despesas', 'up', 'gastos saídas fixos']] },
    { grupo: 'Inteligência', itens: [['jarvis', 'Assistente', 'spark', 'jarvis ia chat perguntar'], ['saude', 'Saúde financeira', 'heart', 'nota pontuação'], ['futuro', 'Futuro financeiro', 'trend', 'projeção cenários simulação'], ['radar', 'Radar de despesas', 'radar', 'duplicidade alerta aumento']] },
    { grupo: 'Patrimônio', itens: [['contas', 'Contas', 'bank', 'banco saldo'], ['cartoes', 'Cartões', 'card', 'fatura limite'], ['parcelamentos', 'Parcelamentos', 'layers', 'parcelas compras'], ['recorrentes', 'Assinaturas e recorrentes', 'repeat', 'fixos mensal'], ['dividas', 'Dívidas', 'alert', 'juros atrasadas quitação']] },
    { grupo: 'Planejar', itens: [['planejamento', 'Orçamento do mês', 'wallet', 'planejamento limite categoria'], ['fluxo', 'Fluxo de caixa', 'swap', 'dia a dia saldo projetado'], ['metas', 'Metas', 'target', 'objetivos reserva investir'], ['relatorios', 'Relatórios', 'chart', 'pdf excel csv exportar']] },
    { grupo: 'Sua conta', itens: [['notificacoes', 'Notificações', 'bell', 'avisos alertas resumo'], ['historico', 'Histórico de alterações', 'clock', 'auditoria restaurar excluído'], ['config', 'Configurações', 'gear', 'preferências backup tema login categorias']] }
  ];
  J.TITULO = {}; J.SECOES.forEach((g) => g.itens.forEach((i) => { J.TITULO[i[0]] = i[1]; }));
  const INTEL = J.SECOES[1].itens;

  const LOGO = `<span class="logo" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16l5-5 4 4 7-8"/></svg></span>`;
  J.LOGO = LOGO;

  /* ---- componentes ---- */
  J.btn = (txt, act, op) => { op = op || {}; return `<button type="button" class="btn ${op.cls || ''}" data-act="${act}" ${op.attrs || ''}>${op.ic ? J.svg(op.ic, op.cls && op.cls.indexOf('sm') >= 0 ? 16 : 18, 2) + ' ' : ''}${txt}</button>`; };
  J.icBtn = (ic, rot, act, attrs) => `<button type="button" class="icon-btn sm" data-act="${act}" ${attrs || ''} aria-label="${J.esc(rot)}" title="${J.esc(rot)}">${J.svg(ic, 16)}</button>`;
  J.vazioBox = (txt, acao, ic) => `<div class="empty"><span class="empty-ic">${J.svg(ic || 'spark', 22)}</span><p>${txt}</p>${acao || ''}</div>`;
  J.pill = (txt, tipo) => `<span class="pill pill-${tipo || 'neutro'}">${txt}</span>`;
  J.est = (txt) => `<em class="est">${txt || 'estimativa'}</em>`;
  J.aviso = (tom, titulo, txt, extra) => `<div class="fx-alert ${tom}">${J.svg(tom === 'ok' ? 'check' : tom === 'info' ? 'spark' : 'alert', 20)}<div><b>${titulo}</b>${txt ? `<p>${txt}</p>` : ''}${extra || ''}</div></div>`;
  J.statusDesp = (d) => {
    if (d.pago) return J.pill('Pago', 'ok');
    const c = J.cartaoDe(d.pag); if (c && !d.fatura) { const v = J.vencimentoDe(d); return v < J.HOJE ? J.pill('Fatura vencida', 'erro') : J.pill(`Fatura ${J.dia(v)}`, 'neutro'); }
    return J.diasAte(d.data) < 0 ? J.pill('Vencido', 'erro') : J.pill('Pendente', 'aviso');
  };
  J.statusRec = (r) => (r.recebido >= r.valor && r.valor > 0 ? J.pill('Recebido', 'ok') : r.recebido > 0 ? J.pill('Parcial', 'aviso') : J.pill('A receber', 'neutro'));
  J.btnPago = (d) => {
    if (d.fatura) return `<button type="button" class="check" data-act="pagarfat" data-id="${d.cid}" data-m="${d.fm}" aria-label="Pagar ${J.esc(d.desc)}"></button>`;
    return `<button type="button" class="check${d.pago ? ' on' : ''}" data-act="pago" data-ch="${J.chaveMov(d)}" aria-pressed="${!!d.pago}" aria-label="${d.pago ? 'Marcar como pendente' : 'Marcar como pago'}: ${J.esc(d.desc)}">${d.pago ? J.svg('check', 16, 2.6) : ''}</button>`;
  };
  J.secao = (titulo, corpo, extra, cls) => `<section class="card ${cls || ''}"><header class="card-h"><h2>${titulo}</h2>${extra || ''}</header>${corpo}</section>`;
  J.kpi = (rot, valor, sub, ic, tom, act) => { const el = act ? 'button type="button"' : 'div'; return `<${el} class="card kpi${act ? ' kpi-a' : ''}" ${act || ''}><div class="kpi-top"><span class="kpi-ic ${tom || ''}">${J.svg(ic, 18)}</span><span class="lbl">${rot}</span></div><div class="kpi-v num ${tom || ''}">${valor}</div>${sub ? `<div class="kpi-s">${sub}</div>` : ''}</${act ? 'button' : 'div'}>`; };
  J.delta = (v, inverso, rot) => {
    if (v == null || !isFinite(v)) return '<span class="delta">sem período anterior</span>';
    const bom = inverso ? v <= 0 : v >= 0;
    return `<span class="delta ${Math.abs(v) < 0.05 ? '' : bom ? 'bom' : 'ruim'}">${Math.abs(v) < 0.05 ? '=' : v > 0 ? '▲' : '▼'} ${J.pct(Math.abs(v))} ${rot || 'vs mês anterior'}</span>`;
  };
  J.seg = (rot, ops, sel, act, cls) => `<div class="seg ${cls || ''}" role="group" aria-label="${rot}">${ops.map((o) => `<button type="button" class="${String(o[0]) === String(sel) ? 'on' : ''}" data-act="${act}" data-v="${o[0]}" aria-pressed="${String(o[0]) === String(sel)}">${o[1]}</button>`).join('')}</div>`;
  J.opts = (lista, sel) => lista.map((o) => { const v = typeof o === 'string' ? o : Array.isArray(o) ? o[0] : o.id, l = typeof o === 'string' ? o : Array.isArray(o) ? o[1] : o.nome; return `<option value="${J.esc(v)}"${String(v) === String(sel == null ? '' : sel) ? ' selected' : ''}>${J.esc(l)}</option>`; }).join('');
  J.campo = (rot, html, cls) => `<label class="fld ${cls || ''}"><span>${rot}</span>${html}</label>`;
  J.inp = (nome, attrs) => `<input name="${nome}" ${attrs || ''}>`;
  J.money = (nome, val, req) => `<input name="${nome}" type="text" inputmode="numeric" data-money placeholder="0,00" autocomplete="off"${val != null && val !== '' ? ` value="${J.fmtNum(typeof val === 'number' ? val : J.parse(val))}"` : ''}${req ? ' required' : ''}>`;
  J.selConta = (nome, sel, attrs) => `<select name="${nome}" ${attrs || ''}>${J.opts(J.nomesContas(sel), sel || J.contaPadrao())}</select>`;
  J.tgl = (nome, rot, on, attrs, ajuda) => `<label class="tgl"><input type="checkbox" name="${nome}" ${attrs || ''} ${on ? 'checked' : ''}><i class="sw" aria-hidden="true"></i><span>${rot}${ajuda ? `<small>${ajuda}</small>` : ''}</span></label>`;
  J.janela = (titulo, corpo, cls) => `<div class="scrim show" data-act="fechar"></div><div class="modal ${cls || ''}" role="dialog" aria-modal="true" aria-labelledby="m-t"><header><h2 id="m-t">${titulo}</h2><button type="button" class="icon-btn sm" data-act="fechar" aria-label="Fechar">${J.svg('x', 18)}</button></header>${corpo}</div>`;
  J.listaContas = (l, vazio) => (l.length ? `<ul class="bills">${l.map((d) => { const n = J.diasAte(d.data); return `<li>${J.btnPago(d)}<button type="button" class="bill-t" ${d.fatura ? `data-act="fatura" data-id="${d.cid}" data-m="${d.fm}"` : `data-act="detalhe" data-ch="${J.chaveMov(d)}"`}><b>${J.esc(d.desc)}</b><small>${J.dia(d.data)} · ${d.fatura ? J.plural(d.n, 'lançamento', 'lançamentos') : J.esc(d.pag || '')}</small></button><span class="mv-v"><b class="num">${J.fmt(d.valor)}</b><span class="when ${n < 0 ? 'late' : n <= 3 ? 'soon' : ''}">${n < 0 ? `${-n}d atrasada` : n === 0 ? 'hoje' : `em ${n}d`}</span></span></li>`; }).join('')}</ul>` : `<p class="muted pad-s">${vazio}</p>`);

  /* ---- mensagens ---- */
  let toastT = null;
  J.toast = (txt, acao) => {
    let el = document.getElementById('toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
    el.textContent = txt;
    if (acao) { const b = document.createElement('button'); b.type = 'button'; b.textContent = acao.rot; b.setAttribute('data-act', acao.act); el.appendChild(b); }
    el.classList.toggle('com-acao', !!acao); el.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), acao ? 7000 : Math.max(2600, txt.length * 55));
  };
  J.fecharToast = () => { const el = document.getElementById('toast'); if (el) el.classList.remove('show'); };

  /* Pergunta com botões. Devolve uma promessa: valor do botão escolhido, ou null se cancelar. */
  J.perguntar = (op) => new Promise((ok) => {
    const ant = document.activeElement, el = document.createElement('div'); el.className = 'perg';
    const bts = op.botoes || [{ v: true, rot: op.ok || 'Confirmar', cls: op.perigo ? 'danger' : '' }];
    el.innerHTML = `<div class="scrim show"></div><div class="modal perg-m" role="alertdialog" aria-modal="true" aria-labelledby="pg-t" aria-describedby="pg-d"><h2 id="pg-t">${J.esc(op.titulo)}</h2><p id="pg-d">${J.esc(op.texto || '').replace(/\n/g, '<br>')}</p><div class="m-act">${op.semCancelar ? '' : `<button type="button" class="btn ghost" data-pg="-1">${J.esc(op.cancelar || 'Cancelar')}</button>`}${bts.map((b, i) => `<button type="button" class="btn ${b.cls || ''}" data-pg="${i}">${J.esc(b.rot)}</button>`).join('')}</div></div>`;
    const fim = (v) => { document.removeEventListener('keydown', tecla, true); el.remove(); if (ant && ant.focus && document.contains(ant)) ant.focus(); ok(v); };
    const tecla = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); if (!op.semCancelar) fim(null); }
      if (e.key === 'Tab') { const f = [...el.querySelectorAll('button')], i = f.indexOf(document.activeElement); e.preventDefault(); e.stopPropagation(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
    };
    el.addEventListener('click', (e) => { e.stopPropagation(); const b = e.target.closest('[data-pg]'); if (b) { const i = +b.getAttribute('data-pg'); fim(i < 0 ? null : bts[i].v); } else if (e.target.classList.contains('scrim') && !op.semCancelar) fim(null); });
    document.addEventListener('keydown', tecla, true); document.body.appendChild(el);
    el.querySelector(op.perigo || op.semCancelar ? '[data-pg]' : '[data-pg="0"]').focus();
  });
  J.confirmar = (titulo, texto, ok, perigo) => J.perguntar({ titulo, texto, ok, perigo }).then((v) => v === true);

  /* Tema: 'auto' segue o claro/escuro do aparelho */
  const claroMQ = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: light)') : null;
  J.temaEfetivo = () => { const t = J.dados.config.tema; return t === 'claro' || t === 'escuro' ? t : claroMQ && claroMQ.matches ? 'claro' : 'escuro'; };
  J.aplicarTema = () => {
    const t = J.temaEfetivo(); document.documentElement.setAttribute('data-tema', t);
    const mt = document.querySelector('meta[name="theme-color"]'); if (mt) mt.setAttribute('content', t === 'claro' ? '#F3F5F4' : '#090B0B');
  };
  if (claroMQ && claroMQ.addEventListener) claroMQ.addEventListener('change', () => J.aplicarTema());

  /* ---- casca da aplicação ---- */
  const saudacao = () => { const h = new Date().getHours(); return h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };
  const SEM_MES = ['calendario', 'futuro', 'radar', 'fluxo', 'dividas', 'notificacoes', 'historico', 'config', 'metas', 'recorrentes', 'relatorios'];
  J.seletorMes = () => `<div class="period" role="group" aria-label="Mês"><button type="button" data-act="mesd" data-d="-1" aria-label="Mês anterior">${J.svg('prev', 18)}</button><button type="button" class="per-m" data-act="meshoje" title="Voltar ao mês atual">${J.nomeMes(J.ui.mes)}</button><button type="button" data-act="mesd" data-d="1" aria-label="Próximo mês">${J.svg('next', 18)}</button></div>`;

  J.shell = (conteudo) => {
    const D = J.dados, u = J.ui, nome = D.config.nome ? `, ${J.esc(D.config.nome.split(' ')[0])}` : '', novas = J.naoLidas ? J.naoLidas() : 0;
    const nav = J.SECOES.map((g) => `<div class="nav-g"><span class="nav-gt">${g.grupo}</span>${g.itens.map((i) => `<button type="button" class="nav-i${u.tab === i[0] ? ' on' : ''}" data-act="tab" data-tab="${i[0]}"${u.tab === i[0] ? ' aria-current="page"' : ''} title="${i[1]}">${J.svg(i[2])}<span>${i[1]}</span></button>`).join('')}</div>`).join('');
    const intel = INTEL.some((i) => i[0] === u.tab), usaMes = SEM_MES.indexOf(u.tab) < 0;
    const bottom = [['visao', 'Início', 'home'], ['lancamentos', 'Extrato', 'list'], null, ['jarvis', 'Inteligência', 'spark'], ['mais', 'Mais', 'grid']].map((i) => {
      if (!i) return `<button type="button" class="bn-add" data-act="mais" aria-label="Adicionar">${J.svg('plus', 26, 2.4)}</button>`;
      const on = i[0] === 'mais' ? u.sheet || (['visao', 'lancamentos'].indexOf(u.tab) < 0 && !intel) : i[0] === 'jarvis' ? intel && !u.sheet : u.tab === i[0] && !u.sheet;
      return `<button type="button" class="bn${on ? ' on' : ''}" data-act="${i[0] === 'mais' ? 'sheet' : 'tab'}" data-tab="${i[0]}"${on ? ' aria-current="page"' : ''}>${J.svg(i[2], 22)}<span>${i[1]}</span></button>`;
    }).join('');
    const sheet = u.sheet ? `<div class="scrim" data-act="sheet"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="Todas as seções"><div class="grab"></div><button type="button" class="busca-b" data-act="busca">${J.svg('search', 18)}<span>Buscar em tudo</span></button>${J.SECOES.map((g) => `<div class="sheet-g"><span class="nav-gt">${g.grupo}</span><div class="sheet-grid">${g.itens.map((i) => `<button type="button" class="sheet-i${u.tab === i[0] ? ' on' : ''}" data-act="tab" data-tab="${i[0]}">${J.svg(i[2], 22)}<span>${i[1]}</span></button>`).join('')}</div></div>`).join('')}</div>` : '';
    const faixa = intel ? `<div class="faixa" role="group" aria-label="Inteligência">${INTEL.map((i) => `<button type="button" class="${u.tab === i[0] ? 'on' : ''}" data-act="tab" data-tab="${i[0]}"${u.tab === i[0] ? ' aria-current="page"' : ''}>${J.svg(i[2], 16)}${i[1].split(' ')[0]}</button>`).join('')}</div>` : '';
    return `<div class="app"${u.modal || u.sheet ? ' data-aberto' : ''}>
      <a class="pular" href="#conteudo">Pular para o conteúdo</a>
      <aside class="side"><div class="brand">${LOGO}<div><b>Jarvis</b><small>Finance</small></div></div>
        <button type="button" class="side-add" data-act="mais">${J.svg('plus', 18, 2.2)}<span>Adicionar</span></button>
        <nav aria-label="Seções">${nav}</nav></aside>
      <div class="main-col">
        <header class="top">
          <div class="hello"><span class="m-logo">${LOGO}</span><div><h1>${saudacao()}${nome}</h1><p>${J.dataExtenso()}</p></div></div>
          <button type="button" class="busca-b top-busca" data-act="busca">${J.svg('search', 18)}<span>Buscar</span><kbd>Ctrl K</kbd></button>
          <div class="top-r">
            <button type="button" class="icon-btn so-cel" data-act="busca" aria-label="Buscar">${J.svg('search')}</button>
            <button type="button" class="icon-btn" data-act="ocultar" aria-pressed="${!!D.config.ocultar}" aria-label="${D.config.ocultar ? 'Mostrar valores' : 'Ocultar valores'}" title="${D.config.ocultar ? 'Mostrar valores' : 'Ocultar valores'}">${J.svg(D.config.ocultar ? 'eyeOff' : 'eye')}</button>
            <button type="button" class="icon-btn" data-act="tab" data-tab="notificacoes" aria-label="Notificações${novas ? ` (${novas} novas)` : ''}">${J.svg('bell')}${novas ? `<span class="badge">${novas > 9 ? '9+' : novas}</span>` : ''}</button>
            <button type="button" class="avatar" data-act="tab" data-tab="config" aria-label="Perfil e configurações">${D.config.nome ? J.esc(D.config.nome.trim().charAt(0).toUpperCase()) : J.svg('user', 18)}</button>
          </div>
        </header>
        <main id="conteudo" tabindex="-1" class="${u.animar ? 'animar' : ''}">${faixa}<div class="page-h"><h2 class="page-t">${J.TITULO[u.tab]}</h2><div class="page-r">${usaMes ? J.seletorMes() : ''}${u.tab === 'visao' ? `<button type="button" class="icon-btn" data-act="widgets" aria-label="Personalizar o painel" title="Personalizar o painel">${J.svg('sliders')}</button>` : ''}</div></div>${conteudo}
          <footer class="foot">${J.nuvem && J.nuvem.logado() ? 'Seus dados ficam neste aparelho e na sua conta, com backup automático.' : 'Seus dados ficam só neste navegador. Exporte um backup em Configurações.'}</footer></main>
      </div>
      <nav class="bottom" aria-label="Navegação">${bottom}</nav>
      ${sheet}${J.modal()}
    </div>`;
  };
  /* A janela aberta: u.modal = { nome: 'lanc', … } */
  J.modal = () => { const md = J.ui.modal; if (!md) return ''; const f = J.modais[md.nome]; return f ? f(md) || '' : ''; };

  /* Categorias em seletor */
  J.selCat = (nome, sel, attrs) => `<select name="${nome}" ${attrs || ''}>${J.opts(J.catsAtivas(sel), sel)}</select>`;
})(window.J);
