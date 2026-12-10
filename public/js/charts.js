/* Jarvis Finanças · gráficos em SVG próprio, com tooltip e clique */
'use strict';
(function (J) {
  const tip = (txt) => `data-tip="${J.esc(txt)}"`;

  /* Rosca de categorias; cada fatia e cada linha da legenda leva aos lançamentos da categoria */
  J.donut = (cats, rotulo) => {
    const total = cats.reduce((a, r) => a + r.total, 0);
    if (!total) return J.vazioBox('Sem despesas neste período.');
    const R = 74, C = 2 * Math.PI * R;
    let acc = 0;
    const segs = cats.map((r) => {
      const len = r.total / total * C;
      const s = `<circle class="seg" cx="100" cy="100" r="${R}" fill="none" stroke="${r.c.cor}" stroke-width="20" stroke-dasharray="${Math.max(0, len - 2.5).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}" transform="rotate(-90 100 100)" data-act="cat" data-cat="${r.c.id}" ${tip(`${r.c.nome}: ${J.fmt(r.total)} (${J.pct(r.pct)})`)} tabindex="-1"/>`;
      acc += len; return s;
    }).join('');
    const legenda = cats.map((r) => `<button class="leg-row" data-act="cat" data-cat="${r.c.id}"><span class="dot" style="background:${r.c.cor}"></span><span class="n">${r.c.nome}</span><span class="p">${J.pct(r.pct)}</span><span class="v num">${J.fmt(r.total)}</span></button>`).join('');
    return `<div class="donut-wrap"><div class="donut"><svg viewBox="0 0 200 200" role="img" aria-label="Despesas por categoria"><circle cx="100" cy="100" r="${R}" fill="none" class="track" stroke-width="20"/>${segs}</svg>
      <div class="donut-c"><span>${rotulo || 'total'}</span><strong class="num">${J.fmt(total)}</strong></div></div>
      <div class="legend">${legenda}<p class="hint">Toque em uma categoria para ver os lançamentos.</p></div></div>`;
  };

  /* Barras agrupadas: receitas x despesas por mês */
  J.barrasComparativo = (hist) => {
    const H = 180, max = Math.max(1, ...hist.map((r) => Math.max(r.totRec, r.totDesp)));
    const cols = hist.map((r) => `<div class="bcol" ${tip(`${J.nomeMes(r.m)} · receitas ${J.fmt(r.totRec)} · despesas ${J.fmt(r.totDesp)} · saldo ${J.fmt(r.saldo)}`)}>
        <div class="bpair"><i class="b b-in" style="--h:${Math.round(r.totRec / max * H)}px"></i><i class="b b-out" style="--h:${Math.round(r.totDesp / max * H)}px"></i></div>
        <span class="bl${r.m === J.ui.mes ? ' on' : ''}">${J.curtoMes(r.m)}</span></div>`).join('');
    return `<div class="bars" style="--H:${H}px">${cols}</div>
      <div class="chart-leg"><span><i style="background:var(--pos)"></i>Receitas</span><span><i style="background:var(--neg)"></i>Despesas</span></div>`;
  };

  /* Fluxo de caixa: saldo de cada mês, acima ou abaixo de zero */
  J.barrasFluxo = (hist) => {
    const H = 80, max = Math.max(1, ...hist.map((r) => Math.abs(r.saldo)));
    const cols = hist.map((r) => {
      const h = Math.max(2, Math.round(Math.abs(r.saldo) / max * H)), pos = r.saldo >= 0;
      return `<div class="fcol" ${tip(`${J.nomeMes(r.m)} · saldo ${J.fmt(r.saldo)}`)}><div class="fup">${pos ? `<i class="f f-pos" style="--h:${h}px"></i>` : ''}</div><div class="fdown">${pos ? '' : `<i class="f f-neg" style="--h:${h}px"></i>`}</div><span class="bl${r.m === J.ui.mes ? ' on' : ''}">${J.curtoMes(r.m)}</span></div>`;
    }).join('');
    return `<div class="flux" style="--H:${H}px">${cols}</div>`;
  };

  /* Linha: evolução do saldo acumulado */
  J.linhaSaldo = (pontos) => {
    if (pontos.length < 2) return J.vazioBox('Poucos meses com dados para mostrar a evolução.');
    const W = 560, H = 180, P = 18;
    const vals = pontos.map((p) => p.v), min = Math.min(0, ...vals), max = Math.max(1, ...vals);
    const x = (i) => P + i * (W - 2 * P) / (pontos.length - 1), y = (v) => H - P - (v - min) / (max - min || 1) * (H - 2 * P);
    const d = pontos.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' ');
    const area = `${d} L${x(pontos.length - 1).toFixed(1)} ${H - P} L${x(0).toFixed(1)} ${H - P} Z`;
    const zero = min < 0 ? `<line x1="${P}" x2="${W - P}" y1="${y(0)}" y2="${y(0)}" class="zero"/>` : '';
    const dots = pontos.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="5" class="pt" ${tip(`${p.label}: ${J.fmt(p.v)}`)}/>`).join('');
    return `<div class="line"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Evolução do saldo"><defs><linearGradient id="gArea" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#10B981" stop-opacity=".35"/><stop offset="1" stop-color="#10B981" stop-opacity="0"/></linearGradient></defs>${zero}<path d="${area}" fill="url(#gArea)"/><path d="${d}" class="ln" fill="none"/>${dots}</svg>
      <div class="xl">${pontos.map((p) => `<span>${p.curto}</span>`).join('')}</div></div>`;
  };

  /* Barra de progresso */
  J.progresso = (fr, cor) => `<div class="prog"><i style="width:${Math.max(0, Math.min(100, fr * 100)).toFixed(1)}%;background:${cor || 'var(--pos)'}"></i></div>`;

  /* Tooltip flutuante para qualquer elemento com data-tip */
  let caixa = null;
  const mostrar = (el, ev) => {
    if (!caixa) { caixa = document.createElement('div'); caixa.className = 'tooltip'; caixa.setAttribute('role', 'tooltip'); document.body.appendChild(caixa); }
    caixa.textContent = el.getAttribute('data-tip');
    caixa.style.display = 'block';
    const r = el.getBoundingClientRect(), cx = ev && ev.clientX ? ev.clientX : r.left + r.width / 2, cy = r.top;
    const w = caixa.offsetWidth;
    caixa.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, cx - w / 2)) + 'px';
    caixa.style.top = Math.max(8, cy - caixa.offsetHeight - 10) + 'px';
  };
  const esconder = () => { if (caixa) caixa.style.display = 'none'; };
  document.addEventListener('mouseover', (e) => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) mostrar(el, e); else esconder(); });
  document.addEventListener('touchstart', (e) => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) { mostrar(el, e.touches[0]); setTimeout(esconder, 2200); } }, { passive: true });
  window.addEventListener('scroll', esconder, { passive: true });
})(window.J);
