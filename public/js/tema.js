/* tema antes da primeira pintura, para não piscar */
(function () {
  try {
    var c = (JSON.parse(localStorage.getItem('jarvis-financas-v2')) || {}).config || {}, t = c.tema || 'escuro';
    if (!c.temaV5 && t !== 'claro') t = 'escuro';
    if (t === 'auto') t = window.matchMedia('(prefers-color-scheme: light)').matches ? 'claro' : 'escuro';
    document.documentElement.setAttribute('data-tema', t);
  } catch (e) { /* segue no escuro */ }
})();
