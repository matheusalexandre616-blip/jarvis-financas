/* Jarvis Finanças · estrutura da tela, navegação e componentes */
'use strict';
(function (J) {
  J.ui = { tab: 'visao', mes: J.MES_ATUAL, modal: null, sheet: false, notif: false, animar: true,
    filtro: { q: '', tipo: '', cat: '', conta: '', status: '', pag: 1 }, chat: [] };

  J.SECOES = [
    { grupo: 'Geral', itens: [['visao', 'Visão geral', 'home'], ['lancamentos', 'Lançamentos', 'list'], ['receitas', 'Receitas', 'down'], ['despesas', 'Despesas', 'up']] },
    { grupo: 'Patrimônio', itens: [['contas', 'Contas bancárias', 'bank'], ['cartoes', 'Cartões de crédito', 'card'], ['parcelamentos', 'Parcelamentos', 'layers'], ['recorrentes', 'Assinaturas e recorrentes', 'repeat'], ['dividas', 'Dívidas', 'alert']] },
    { grupo: 'Planejar', itens: [['planejamento', 'Planejamento mensal', 'calendar'], ['fluxo', 'Fluxo de caixa', 'trend'], ['metas', 'Metas financeiras', 'target'], ['relatorios', 'Relatórios', 'chart']] },
    { grupo: 'Jarvis', itens: [['jarvis', 'Assistente Jarvis IA', 'spark'], ['config', 'Configurações', 'gear']] }
  ];
  J.TITULO = {}; J.SECOES.forEach((g) => g.itens.forEach((i) => { J.TITULO[i[0]] = i[1]; }));

  const LOGO = `<span class="logo" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16l5-5 4 4 7-8"/></svg></span>`;
  J.LOGO = LOGO;

  /* ---- componentes pequenos ---- */
  J.vazioBox = (txt, acao) => `<div class="empty">${J.svg('spark', 22)}<p>${txt}</p>${acao || ''}</div>`;
  J.pill = (txt, tipo) => `<span class="pill pill-${tipo || 'neutro'}">${txt}</span>`;
  J.statusDesp = (d) => (d.pago ? J.pill('Pago', 'ok') : J.diasAte(d.data) < 0 ? J.pill('Vencido', 'erro') : J.pill('Pendente', 'aviso'));
  J.statusRec = (r) => (r.recebido >= r.valor && r.valor > 0 ? J.pill('Recebido', 'ok') : r.recebido > 0 ? J.pill('Parcial', 'aviso') : J.pill('A receber', 'neutro'));
  J.btnPago = (d) => {
    const kind = d.origem === 'fixa' ? 'fixa' : d.origem === 'parcela' ? 'parc' : 'var', id = d.origem === 'fixa' ? d.fid : d.origem === 'parcela' ? d.pid : d.id;
    return `<button class="check${d.pago ? ' on' : ''}" data-act="pago" data-kind="${kind}" data-id="${id}" data-m="${(d.data || J.ui.mes).slice(0, 7)}" aria-pressed="${d.pago}" aria-label="${d.pago ? 'Marcar como pendente' : 'Marcar como pago'}: ${J.esc(d.desc)}">${d.pago ? J.svg('check', 16, 2.6) : ''}</button>`;
  };
  J.secao = (titulo, corpo, extra, cls) => `<section class="card ${cls || ''}"><header class="card-h"><h2>${titulo}</h2>${extra || ''}</header>${corpo}</section>`;
  J.kpi = (rot, valor, sub, ic, tom) => `<div class="card kpi"><div class="kpi-top"><span class="kpi-ic ${tom || ''}">${J.svg(ic, 18)}</span><span class="lbl">${rot}</span></div><div class="kpi-v num ${tom || ''}">${valor}</div>${sub ? `<div class="kpi-s">${sub}</div>` : ''}</div>`;
  J.delta = (v, inverso) => {
    if (v == null || !isFinite(v)) return '<span class="delta">sem mês anterior</span>';
    const bom = inverso ? v <= 0 : v >= 0;
    return `<span class="delta ${bom ? 'bom' : 'ruim'}">${v >= 0 ? '▲' : '▼'} ${J.pct(Math.abs(v))} vs mês anterior</span>`;
  };
  J.opts = (lista, sel) => lista.map((o) => { const v = typeof o === 'string' ? o : o.id, l = typeof o === 'string' ? o : o.nome; return `<option value="${J.esc(v)}"${v === sel ? ' selected' : ''}>${J.esc(l)}</option>`; }).join('');
  J.campo = (rot, html, cls) => `<label class="fld ${cls || ''}"><span>${rot}</span>${html}</label>`;
  J.inp = (nome, attrs) => `<input name="${nome}" ${attrs || ''}>`;
  J.money = (nome, val, req) => `<input name="${nome}" type="text" inputmode="numeric" data-money placeholder="0,00" autocomplete="off"${val != null && val !== '' ? ` value="${J.fmtNum(J.parse(val))}"` : ''}${req ? ' required' : ''}>`;
  J.selConta = (nome, sel) => `<select name="${nome}">${J.opts(J.nomesContas(), sel || J.nomesContas()[0])}</select>`;

  let toastT = null;
  J.toast = (txt) => {
    let el = document.getElementById('toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = txt; el.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), Math.max(2600, txt.length * 55));
  };

  /* Tema: 'auto' segue o claro/escuro do aparelho */
  const claroMQ = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
  J.temaEfetivo = () => { const t = J.dados.config.tema; return t === 'claro' || t === 'escuro' ? t : claroMQ && claroMQ.matches ? 'claro' : 'escuro'; };
  J.aplicarTema = () => {
    const t = J.temaEfetivo(); document.documentElement.setAttribute('data-tema', t);
    const mt = document.querySelector('meta[name="theme-color"]'); if (mt) mt.setAttribute('content', t === 'claro' ? '#F4F5F7' : '#0A0B0D');
  };
  if (claroMQ && claroMQ.addEventListener) claroMQ.addEventListener('change', J.aplicarTema);

  /* ---- casca da aplicação ---- */
  const saudacao = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };

  J.shell = (conteudo) => {
    const D = J.dados, u = J.ui, alertas = J.alertas(J.MES_ATUAL), nome = D.config.nome ? `, ${J.esc(D.config.nome.split(' ')[0])}` : '';
    const nav = J.SECOES.map((g) => `<div class="nav-g"><span class="nav-gt">${g.grupo}</span>${g.itens.map((i) => `<button class="nav-i${u.tab === i[0] ? ' on' : ''}" data-act="tab" data-tab="${i[0]}"${u.tab === i[0] ? ' aria-current="page"' : ''} title="${i[1]}">${J.svg(i[2])}<span>${i[1]}</span></button>`).join('')}</div>`).join('');
    const seletor = `<div class="period" role="group" aria-label="Período"><button data-act="mesd" data-d="-1" aria-label="Mês anterior">${J.svg('prev', 18)}</button><span>${J.nomeMes(u.mes)}</span><button data-act="mesd" data-d="1" aria-label="Próximo mês">${J.svg('next', 18)}</button></div>`;
    const notif = u.notif ? `<div class="notif-panel" role="dialog" aria-label="Notificações"><header><b>Notificações</b><button class="icon-btn sm" data-act="notif" aria-label="Fechar">${J.svg('x', 16)}</button></header>${alertas.length ? alertas.map((a) => `<button class="notif-i ${a.tipo}" data-act="tab" data-tab="${a.ir}"><span class="ni-ic">${J.svg(a.ic, 16)}</span><span><b>${J.esc(a.t)}</b><small>${J.esc(a.d)}</small></span></button>`).join('') : '<p class="muted pad">Nenhuma notificação agora.</p>'}</div>` : '';
    const bottom = [['visao', 'Início', 'home'], ['lancamentos', 'Lançamentos', 'list'], null, ['jarvis', 'Jarvis', 'spark'], ['mais', 'Mais', 'grid']].map((i) => i
      ? `<button class="bn${(u.tab === i[0] || (i[0] === 'mais' && u.sheet)) ? ' on' : ''}" data-act="${i[0] === 'mais' ? 'sheet' : 'tab'}" data-tab="${i[0]}">${J.svg(i[2], 22)}<span>${i[1]}</span></button>`
      : `<button class="bn-add" data-act="rapido" aria-label="Lançamento rápido">${J.svg('plus', 26, 2.4)}</button>`).join('');
    const sheet = u.sheet ? `<div class="scrim" data-act="sheet"></div><div class="sheet" role="dialog" aria-label="Todas as seções"><div class="grab"></div>${J.SECOES.map((g) => `<div class="sheet-g"><span class="nav-gt">${g.grupo}</span><div class="sheet-grid">${g.itens.map((i) => `<button class="sheet-i${u.tab === i[0] ? ' on' : ''}" data-act="tab" data-tab="${i[0]}">${J.svg(i[2], 22)}<span>${i[1]}</span></button>`).join('')}</div></div>`).join('')}</div>` : '';
    return `<div class="app">
      <aside class="side"><div class="brand">${LOGO}<div><b>Jarvis</b><small>Finanças</small></div></div><nav aria-label="Seções">${nav}</nav>
        <button class="side-add" data-act="novo">${J.svg('plus', 18, 2.2)}<span>Novo lançamento</span></button></aside>
      <div class="main-col">
        <header class="top">
          <div class="hello"><span class="m-logo">${LOGO}</span><div><h1>${saudacao()}${nome}</h1><p>${J.dataExtenso()}</p></div></div>
          <div class="top-r">${seletor}
            <button class="icon-btn" data-act="ocultar" aria-label="${D.config.ocultar ? 'Mostrar valores' : 'Ocultar valores'}" title="${D.config.ocultar ? 'Mostrar valores' : 'Ocultar valores'}">${J.svg(D.config.ocultar ? 'eyeOff' : 'eye')}</button>
            <div class="notif-w"><button class="icon-btn" data-act="notif" aria-label="Notificações (${alertas.length})" aria-expanded="${u.notif}">${J.svg('bell')}${alertas.length ? `<span class="badge">${alertas.length > 9 ? '9+' : alertas.length}</span>` : ''}</button>${notif}</div>
            <button class="avatar" data-act="tab" data-tab="config" aria-label="Perfil e configurações">${D.config.nome ? J.esc(D.config.nome.trim().charAt(0).toUpperCase()) : J.svg('user', 18)}</button>
          </div>
        </header>
        <main id="conteudo" class="${u.animar ? 'animar' : ''}"><div class="page-h"><h2 class="page-t">${J.TITULO[u.tab]}</h2>${u.tab !== 'visao' ? `<span class="page-m">${J.nomeMes(u.mes)}</span>` : ''}</div>${conteudo}
          <footer class="foot">${J.nuvem && J.nuvem.logado() ? 'Seus dados ficam neste aparelho e na sua conta, com backup automático.' : 'Seus dados ficam só neste navegador. Entre na sua conta em Configurações para ter backup automático.'}</footer></main>
      </div>
      <nav class="bottom" aria-label="Navegação">${bottom}</nav>
      <button class="fab" data-act="rapido" aria-label="Lançamento rápido, por texto ou voz" title="Lançamento rápido">${J.svg('plus', 26, 2.4)}</button>
      ${sheet}${J.modal ? J.modal() : ''}
    </div>`;
  };
})(window.J);
