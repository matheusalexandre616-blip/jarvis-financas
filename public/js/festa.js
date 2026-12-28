/* Jarvis Finanças · conquista de meta: confete e selo */
'use strict';
(function (J) {
  const CORES = ['#10B981', '#E5B567', '#60A5FA', '#A78BFA', '#F472B6'];
  J.confete = () => {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cv = document.createElement('canvas'), W = cv.width = window.innerWidth, H = cv.height = window.innerHeight, c = cv.getContext('2d');
    if (!c) return;
    cv.className = 'confete'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv);
    const ps = Array.from({ length: 130 }, (_, i) => ({ x: W / 2 + (Math.random() - 0.5) * W * 0.3, y: H * 0.42, vx: (Math.random() - 0.5) * 15, vy: -7 - Math.random() * 11, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.35, w: 6 + Math.random() * 6, h: 4 + Math.random() * 4, cor: CORES[i % CORES.length] }));
    let ant = performance.now(); const ini = ant, DUR = 3200;
    const passo = (t) => {
      const dt = Math.min(3, (t - ant) / 16.7), idade = t - ini; ant = t;
      c.clearRect(0, 0, W, H); c.globalAlpha = Math.max(0, Math.min(1, (DUR - idade) / 800));
      ps.forEach((p) => { p.vy += 0.32 * dt; p.vx *= Math.pow(0.985, dt); p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.cor; c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); c.restore(); });
      if (idade < DUR) requestAnimationFrame(passo); else cv.remove();
    };
    requestAnimationFrame(passo);
  };
  J.selo = (tam) => `<svg class="selo" width="${tam || 22}" height="${tam || 22}" viewBox="0 0 48 48" aria-hidden="true"><path d="M16 28l-5 16 8-4 5 6 5-6 8 4-5-16z" fill="var(--pos)"/><circle cx="24" cy="19" r="16" fill="var(--gold)"/><circle cx="24" cy="19" r="12" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.5"/><path d="M17.5 19.5l4.5 4.5 8.5-9.5" fill="none" stroke="#1F1503" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  /* Painel de comemoração */
  J.painelConquista = (g) => `<div class="scrim show" data-act="fechar"></div><div class="modal conquista" role="dialog" aria-modal="true" aria-labelledby="m-t">${J.selo(92)}<h2 id="m-t">Meta batida!</h2><p>Você juntou <b class="num">${J.fmt(g.guardado)}</b> para <b>${J.esc(g.nome)}</b>.</p><p class="muted sm">O selo fica guardado na meta.</p><button class="btn" data-act="fechar">Continuar</button></div>`;
})(window.J);
