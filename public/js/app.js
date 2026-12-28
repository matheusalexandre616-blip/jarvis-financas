/* Jarvis Finance · renderização, eventos e atalhos. As ações de cada tela ficam registradas em J.acoes, J.envios e J.modais. */
'use strict';
(function (J) {
  const u = J.ui, $ = (s) => document.querySelector(s);
  const reduzir = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Animação dos números principais */
  const contar = () => {
    if (reduzir() || J.dados.config.ocultar) return;
    document.querySelectorAll('#conteudo .hero-v, #conteudo .hero-grid b, #conteudo .kpi-v').forEach((el) => {
      const texto = el.textContent, ini = performance.now(), dur = 700; if (!/^-?R\$\s?[\d.]+,\d{2}$/.test(texto)) return;
      const alvo = J.parse(texto), passo = (t) => { const p = Math.min(1, Math.max(0, (t - ini) / dur)), e = 1 - Math.pow(1 - p, 3); el.textContent = p < 1 ? J.fmt(alvo * e) : texto; if (p < 1) requestAnimationFrame(passo); };
      requestAnimationFrame(passo);
    });
  };

  let ultimoModal = null, foco = null;
  J.render = () => {
    J.aplicarTema(); if (u.sheet || u.pendente || (u.modal && !ultimoModal)) J.fecharToast();
    const y = window.scrollY, ativo = document.activeElement, eraModal = !!ultimoModal;
    if (u.modal && !eraModal && ativo && ativo.getAttribute) foco = ativo.getAttribute('data-act') ? [ativo.getAttribute('data-act'), ativo.getAttribute('data-ch') || ativo.getAttribute('data-id') || ativo.getAttribute('data-tab')] : null;
    const rolM = u.modal && u.modal === ultimoModal && $('.modal') ? $('.modal').scrollTop : 0;
    let html; try { html = (J.views[u.tab] || J.views.visao)(); } catch (e) { J.erro(e, 'tela ' + u.tab); html = J.aviso('erro', 'Esta tela encontrou um problema', 'Seus dados estão salvos. Volte ao Início ou exporte um backup em Configurações. O erro ficou registrado no Histórico.', J.btn('Ir para o Início', 'tab', { cls: 'sm ghost', attrs: 'data-tab="visao"' })); }
    $('#app').innerHTML = J.shell(html);
    document.documentElement.classList.toggle('travado', !!(u.modal || u.sheet));
    if (u.animar) { contar(); u.animar = false; } else window.scrollTo(0, y);
    const box = $('#msgs'); if (box) box.scrollTop = box.scrollHeight;
    /* a animação de abrir só vale na primeira vez, não a cada atualização da tela */
    const md = $('#app .modal'); if (md && u.modal === ultimoModal) { md.classList.add('parado'); const sc = $('#app .scrim'); if (sc) sc.classList.add('parado'); md.scrollTop = rolM; }
    const novo = u.modal && u.modal !== ultimoModal; ultimoModal = u.modal;
    if (novo) { const f = md && md.querySelector('input:not([type=checkbox]):not([type=hidden]):not([type=file]):not([type=radio]), .btn'); if (f && (f.tagName === 'BUTTON' || window.matchMedia('(min-width: 761px)').matches)) f.focus({ preventScroll: true }); else if (md) { md.tabIndex = -1; md.focus({ preventScroll: true }); } }
    else if (!u.modal && eraModal && foco) { const alvo = [...document.querySelectorAll(`[data-act="${foco[0]}"]`)].find((e) => !foco[1] || [e.getAttribute('data-ch'), e.getAttribute('data-id'), e.getAttribute('data-tab')].indexOf(foco[1]) >= 0); if (alvo) alvo.focus({ preventScroll: true }); foco = null; }
    J.mostrarAnexos(); J.previaParcelas();
  };
  J.ir = (tab) => { if (!J.views[tab]) tab = 'visao'; J.fecharModal(); u.tab = tab; u.sheet = false; u.animar = true; J.render(); window.scrollTo(0, 0); };
  J.fecharModal = () => { if (u.modal && u.modal.nome === 'mais') { J.vozAbortar(); u.pendente = null; } u.modal = null; };

  /* ---- salvar com desfazer ---- */
  let ultimaFoto = null;
  J.foto = () => JSON.stringify(J.dados);
  J.mudou = (msg, foto) => { if (foto) ultimaFoto = foto; J.salvar(); J.render(); if (msg) J.toast(msg, foto ? { rot: 'Desfazer', act: 'desfazer' } : null); };
  J.acoes.desfazer = () => { if (!ultimaFoto) return false; J.dados = J.normalizar(JSON.parse(ultimaFoto)); ultimaFoto = null; J.limparCache(); u.modal = null; J.mudou('Desfeito.'); return false; };

  /* ---- registro de erros: fica só neste aparelho, sem valores nem descrições ---- */
  J.erro = (e, onde) => { try { const l = JSON.parse(localStorage.getItem('jarvis-erros') || '[]'); l.unshift({ em: new Date().toISOString(), onde: onde || '', msg: String((e && e.message) || e).slice(0, 300), pilha: String((e && e.stack) || '').split('\n').slice(1, 4).join(' ').replace(/https?:\/\/[^/]+/g, '').slice(0, 400) }); localStorage.setItem('jarvis-erros', JSON.stringify(l.slice(0, 30))); } catch (x) { /* sem espaço */ } };
  J.erros = () => { try { return JSON.parse(localStorage.getItem('jarvis-erros') || '[]'); } catch (e) { return []; } };
  window.addEventListener('error', (e) => J.erro(e.error || e.message, 'janela'));
  window.addEventListener('unhandledrejection', (e) => J.erro(e.reason, 'promessa'));

  /* ---- navegação ---- */
  Object.assign(J.acoes, {
    tab: (b) => { const t = b.getAttribute('data-tab'); if (t === 'lancamentos' && u.tab !== t) u.filtro = J.FILTRO(); J.ir(t); return false; },
    mesd: (b) => { u.mes = J.addMeses(u.mes, +b.getAttribute('data-d')); u.filtro.pag = 1; u.calDia = 0; u.animar = true; },
    meshoje: () => { u.mes = J.MES_ATUAL; },
    mes: (b) => { u.mes = b.getAttribute('data-m'); u.per = 'mes'; J.ir('visao'); return false; },
    sheet: () => { u.sheet = !u.sheet; },
    ocultar: () => { J.dados.config.ocultar = !J.dados.config.ocultar; J.salvar(); },
    fechar: () => { J.fecharModal(); },
    recarregar: () => { location.reload(); return false; }
  });

  const rodar = (r) => { if (r && r.then) r.then((x) => { if (x !== false) J.render(); }).catch((e) => { J.erro(e, 'ação'); J.toast('Algo deu errado. Nada foi perdido; tente de novo.'); }); else if (r !== false) J.render(); };
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-act]'); if (!b || b.disabled) return;
    if (b.getAttribute('data-act') === 'fechar' && b.classList.contains('scrim') && u.modal && u.modal.nome === 'lanc' && u.modal.sujo) { J.confirmar('Descartar o que você digitou?', '', 'Descartar', true).then((ok) => { if (ok) { u.modal = null; J.render(); } }); return; }
    const f = J.acoes[b.getAttribute('data-act')]; if (!f) return;
    if (b.closest('#toast')) J.fecharToast();
    try { rodar(f(b, Number(b.getAttribute('data-id')), e)); } catch (er) { J.erro(er, 'ação ' + b.getAttribute('data-act')); J.toast('Algo deu errado. Nada foi perdido; tente de novo.'); }
  });

  document.addEventListener('submit', (e) => {
    const f = e.target, tipo = f.getAttribute('data-form'); if (!tipo) return; e.preventDefault();
    if (f.dataset.enviando) return; const h = J.envios[tipo]; if (!h) return;
    const fd = new FormData(f), g = (n) => String(fd.get(n) == null ? '' : fd.get(n)).trim();
    try { const r = h(g, fd, f, e.submitter); if (r && r.then) { f.dataset.enviando = '1'; r.finally(() => { delete f.dataset.enviando; }); } rodar(r); } catch (er) { J.erro(er, 'formulário ' + tipo); J.toast('Não consegui salvar. Tente de novo.'); }
  });

  /* ---- digitação e seletores ---- */

  document.addEventListener('input', (e) => {
    const el = e.target; if (!el.getAttribute) return;
    if (el.hasAttribute('data-money')) { el.value = J.mascara(el.value); try { el.setSelectionRange(el.value.length, el.value.length); } catch (er) { /* ignora */ } }
    if (el.form && el.form.getAttribute('data-form') === 'lanc') { if (u.modal) u.modal.sujo = true; J.previaParcelas(); }
    const h = J.digitou[el.getAttribute('data-input')]; if (h) { h(el); return; }
    const p = el.getAttribute('data-pend'); if (p && u.pendente && el.tagName === 'INPUT' && el.type !== 'date') { u.pendente[p] = p === 'valor' ? J.parse(el.value) : p === 'n' || p === 'dia' ? parseInt(el.value, 10) : el.value; return; }
    const ff = el.getAttribute('data-filtro'); if (ff === 'min' || ff === 'max') { u.filtro[ff] = el.value; u.filtro.pag = 1; $('#tabela-lanc').innerHTML = J.tabelaLanc(); }
  });
  J.digitou.q = (el) => { u.filtro.q = el.value; u.filtro.pag = 1; const t = $('#tabela-lanc'); if (t) t.innerHTML = J.tabelaLanc(); };
  document.addEventListener('change', (e) => {
    const el = e.target; if (!el.getAttribute) return; const h = J.escolheu[el.getAttribute('data-muda')] || J.escolheu['#' + el.id]; if (h) { h(el); return; }
    const pk = el.getAttribute('data-pend');
    if (pk && u.pendente) { if (el.tagName === 'SELECT' || el.type === 'date') { u.pendente[pk] = pk === 'data' ? (/^\d{4}-\d{2}-\d{2}$/.test(el.value) ? el.value : null) : el.value; u.pendente.duvidas = (u.pendente.duvidas || []).filter((d) => d !== pk); J.render(); } return; }
    const k = el.getAttribute('data-filtro'); if (k && k !== 'min' && k !== 'max') { u.filtro[k] = el.value; u.filtro.pag = 1; J.render(); }
  });
  J.escolheu.conta = () => { J.guardarForm(); J.render(); };

  /* ---- teclado ---- */
  const irPor = { i: 'visao', e: 'lancamentos', c: 'calendario', a: 'jarvis', s: 'saude', f: 'futuro', m: 'metas', r: 'relatorios', t: 'cartoes' }; let esperaG = 0;
  J.ATALHOS = [['Ctrl K ou /', 'Buscar em tudo'], ['N', 'Adicionar'], ['D', 'Nova despesa'], ['R', 'Nova receita'], ['O', 'Ocultar ou mostrar valores'], ['← e →', 'Mês anterior e próximo'], ['G depois I', 'Início'], ['G depois E', 'Extrato'], ['G depois C', 'Calendário'], ['G depois A', 'Assistente'], ['G depois S', 'Saúde financeira'], ['G depois F', 'Futuro financeiro'], ['G depois T', 'Cartões'], ['G depois M', 'Metas'], ['G depois R', 'Relatórios'], ['Esc', 'Fechar janela'], ['?', 'Ver os atalhos']];
  J.modais.atalhos = () => J.janela('Atalhos do teclado', `<dl class="conf-l atalhos">${J.ATALHOS.map((a) => `<dt><kbd>${a[0]}</kbd></dt><dd>${a[1]}</dd>`).join('')}</dl>`);
  J.acoes.atalhos = () => { u.modal = { nome: 'atalhos' }; };
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); J.acoes.busca(); J.render(); return; }
    if (e.key === 'Escape' && (u.modal || u.sheet)) { J.fecharModal(); u.sheet = false; J.render(); return; }
    if (e.key === 'Tab' && u.modal) { const md = $('#app .modal'); if (!md) return; const f = [...md.querySelectorAll('button, input:not([type=hidden]), select, textarea, a[href]')].filter((x) => !x.disabled && x.offsetParent); if (!f.length) return; const a = document.activeElement; if (e.shiftKey ? a === f[0] || !md.contains(a) : a === f[f.length - 1] || !md.contains(a)) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } return; }
    if (e.ctrlKey || e.metaKey || e.altKey || u.modal || u.sheet || (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]'))) return;
    const t = e.key.toLowerCase();
    if (Date.now() - esperaG < 1200 && irPor[t]) { esperaG = 0; e.preventDefault(); J.ir(irPor[t]); return; }
    if (t === 'g') { esperaG = Date.now(); return; }
    const novo = (tipo) => { u.modal = { nome: 'lanc', tipo }; };
    const m = { '/': () => J.acoes.busca(), n: () => J.acoes.mais(), d: () => novo('despesa'), r: () => novo('receita'), o: () => J.acoes.ocultar(), '?': () => J.acoes.atalhos(), arrowleft: () => { if (!$('.period')) return false; u.mes = J.addMeses(u.mes, -1); }, arrowright: () => { if (!$('.period')) return false; u.mes = J.addMeses(u.mes, 1); } }[t];
    if (m && !(t.indexOf('arrow') === 0 && e.target.closest('[role=dialog]'))) { if (m() !== false) { e.preventDefault(); J.render(); } }
  });

  /* Link de importação: os dados vêm no "#importar=..." da URL. O trecho depois do # não é enviado ao servidor. */
  const importarDoLink = async () => {
    const h = location.hash || ''; if (h.indexOf('#importar=') !== 0) return;
    history.replaceState(null, '', location.pathname + location.search);
    try {
      let b64 = h.slice(10).replace(/-/g, '+').replace(/_/g, '/'); while (b64.length % 4) b64 += '=';
      const d = J.lerBackup(new TextDecoder('utf-8').decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))));
      if (!await J.confirmar('Importar os dados deste link?', J.temDados() ? 'Os dados que estão neste navegador serão substituídos. Só continue se o link for seu.' : 'Só continue se o link for seu.', 'Importar', J.temDados())) return;
      const foto = J.foto(); J.dados = d; J.registrar('importou', '', { desc: 'Dados de um link' }); u.tab = 'visao'; u.mes = J.MES_ATUAL; u.animar = true; J.mudou('Dados importados com sucesso.', foto);
    } catch (er) { J.toast('Não consegui ler os dados deste link.'); }
  };

  /* O app instalado pode ficar dias aberto: ao voltar, confere se o dia virou. Outra aba que salvar atualiza esta. */
  const virouDia = () => { const era = J.MES_ATUAL; if (J.atualizarHoje()) { J.limparCache(); if (u.mes === era) u.mes = J.MES_ATUAL; if (!u.modal) J.render(); } };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') virouDia(); }); setInterval(virouDia, 60000);
  window.addEventListener('storage', (e) => { if (e.key === 'jarvis-financas-v2' && e.newValue) { J.dados = J.carregar(); J.limparCache(); if (!u.modal) J.render(); } });

  J.notif.lerHash(); J.render(); importarDoLink(); J.notif.iniciar(); J.nuvem.iniciar();
})(window.J);
