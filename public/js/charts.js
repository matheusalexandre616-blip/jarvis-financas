/* Jarvis Finance · gráficos em SVG próprio, com tooltip e clique */
'use strict';
(function (J) {
  const tip = (txt) => `data-tip="${J.esc(txt)}"`;

  /* Rosca de categorias: as 7 maiores e o resto em "Demais". Cada fatia e cada linha da legenda leva aos lançamentos. */
  J.donut = (todas, rotulo) => {
    const total = todas.reduce((a, r) => a + r.total, 0);
    if (!total) return J.vazioBox('Sem despesas neste período.', '', 'chart');
    const cats = todas.length > 8 ? todas.slice(0, 7) : todas, resto = todas.slice(cats.length), R = 74, C = 2 * Math.PI * R;
    const fatias = cats.map((r) => ({ nome: r.c.nome, cor: r.c.cor, total: r.total, pct: r.pct, act: `data-act="cat" data-cat="${r.c.id}"` }));
    if (resto.length) { const t = J.r2(resto.reduce((a, r) => a + r.total, 0)); fatias.push({ nome: `Demais (${resto.length})`, cor: 'var(--mut)', total: t, pct: t / total * 100, act: 'data-act="demais"' }); }
    let acc = 0;
    const segs = fatias.map((r) => {
      const len = r.total / total * C, s = `<circle class="seg" cx="100" cy="100" r="${R}" fill="none" stroke="${r.cor}" stroke-width="20" stroke-dasharray="${Math.max(0.5, len - 2.5).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}" transform="rotate(-90 100 100)" ${r.act} ${tip(`${r.nome}: ${J.fmt(r.total)} (${J.pct(r.pct)})`)}/>`;
      acc += len; return s;
    }).join('');
    const linha = (r) => `<button type="button" class="leg-row" ${r.act}><span class="dot" style="background:${r.cor}"></span><span class="n">${r.nome}</span><span class="p">${J.pct(r.pct)}</span><span class="v num">${J.fmt(r.total)}</span></button>`;
    const abre = J.ui.demais && resto.length ? resto.map((r) => linha({ nome: r.c.nome, cor: r.c.cor, total: r.total, pct: r.pct, act: `data-act="cat" data-cat="${r.c.id}"` })).join('') : '';
    return `<div class="donut-wrap"><div class="donut"><svg viewBox="0 0 200 200" role="img" aria-label="Despesas por categoria. Os valores estão na lista ao lado."><circle cx="100" cy="100" r="${R}" fill="none" class="track" stroke-width="20"/>${segs}</svg>
      <div class="donut-c"><span>${rotulo || 'total'}</span><strong class="num">${J.fmt(total)}</strong></div></div>
      <div class="legend">${fatias.map(linha).join('')}${abre}</div></div>`;
  };
  J.acoes.demais = () => { J.ui.demais = !J.ui.demais; };

  /* Barras agrupadas: receitas x despesas por mês. Tocar abre o extrato do mês. */
  J.barrasComparativo = (hist) => {
    const H = 180, max = Math.max(1, ...hist.map((r) => Math.max(r.totRec, r.totDesp)));
    const cols = hist.map((r) => { const t = `${J.nomeMes(r.m)}: receitas ${J.fmt(r.totRec)}, despesas ${J.fmt(r.totDesp)}, saldo ${J.fmt(r.saldo)}`; return `<button type="button" class="bcol" data-act="ver" data-m="${r.m}" ${tip(t)} aria-label="${J.esc(t)}. Abrir extrato">
        <span class="bpair"><i class="b b-in" style="--h:${Math.round(r.totRec / max * H)}px"></i><i class="b b-out" style="--h:${Math.round(r.totDesp / max * H)}px"></i></span>
        <span class="bl${r.m === J.ui.mes ? ' on' : ''}">${J.curtoMes(r.m)}</span></button>`; }).join('');
    return `<div class="bars" style="--H:${H}px">${cols}</div>
      <div class="chart-leg"><span><i style="background:var(--pos)"></i>Receitas</span><span><i style="background:var(--neg)"></i>Despesas</span></div>`;
  };

  /* Saldo de cada mês, acima ou abaixo de zero */
  J.barrasFluxo = (hist) => {
    const H = 80, max = Math.max(1, ...hist.map((r) => Math.abs(r.saldo)));
    const cols = hist.map((r) => {
      const h = Math.max(2, Math.round(Math.abs(r.saldo) / max * H)), pos = r.saldo >= 0, t = `${J.nomeMes(r.m)}: saldo ${J.fmt(r.saldo)}`;
      return `<button type="button" class="fcol" data-act="ver" data-m="${r.m}" ${tip(t)} aria-label="${J.esc(t)}. Abrir extrato"><span class="fup">${pos ? `<i class="f f-pos" style="--h:${h}px"></i>` : ''}</span><span class="fdown">${pos ? '' : `<i class="f f-neg" style="--h:${h}px"></i>`}</span><span class="bl${r.m === J.ui.mes ? ' on' : ''}">${J.curtoMes(r.m)}</span></button>`;
    }).join('');
    return `<div class="flux" style="--H:${H}px">${cols}</div>`;
  };

  /* Barras horizontais com nome e valor: [{ nome, v, pct, cor, act }] */
  J.listaBarras = (l) => { const max = Math.max(1, ...l.map((x) => x.v)); return `<div class="lbars">${l.map((x) => { const el = x.act ? 'button type="button"' : 'div'; return `<${el} class="bar-row" ${x.act || ''}><span class="mini-row"><span>${J.esc(x.nome)}</span><span class="num"><b>${J.fmt(x.v)}</b>${x.pct != null ? ` <small class="muted">${J.pct(x.pct)}</small>` : ''}</span></span>${J.progresso(x.v / max, x.cor)}</${x.act ? 'button' : 'div'}>`; }).join('')}</div>`; };

  /* Três cenários do futuro no mesmo eixo; cor, traço e nome na ponta identificam cada um */
  J.COR_CEN = { conservador: ['var(--cen-a)', '7 5'], esperado: ['var(--cen-b)', ''], alternativo: ['var(--cen-c)', '2 5'] };
  const curto = (v) => { if (J.dados.config.ocultar) return '••'; const a = Math.abs(v); return (v < 0 ? '−' : '') + (a >= 1e6 ? `${(a / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi` : a >= 1000 ? `${(a / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : Math.round(a)); };
  J.linhasCenarios = (cens) => {
    const cel = window.innerWidth < 760, W = cel ? 340 : 640, H = cel ? 210 : 240, P = 10, E = 46, n = cens[0].pontos.length, vals = [].concat(...cens.map((c) => c.pontos.map((p) => p.v))), min = Math.min(0, ...vals), max = Math.max(1, ...vals), amp = max - min || 1;
    const x = (i) => E + i * (W - E - P) / (n - 1), y = (v) => H - P - (v - min) / amp * (H - 2 * P), marcas = [min, min + amp / 2, max].concat(min < 0 ? [0] : []).filter((v, i, l) => l.every((o, j) => j >= i || Math.abs(o - v) > amp * 0.12));
    const grade = marcas.map((v) => `<line x1="${E}" x2="${W - P}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="${v === 0 && min < 0 ? 'zero' : 'grade'}"/><text x="${E - 6}" y="${(y(v) + 4).toFixed(1)}" class="eixo" text-anchor="end">${curto(v)}</text>`).join('');
    const linhas = cens.map((c) => `<path d="${c.pontos.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.v).toFixed(1)}`).join('')}" fill="none" stroke="${J.COR_CEN[c.id][0]}" stroke-width="2" stroke-dasharray="${J.COR_CEN[c.id][1]}" stroke-linejoin="round"/>`).join('');
    const passo = Math.max(1, Math.round(n / 60)), faixas = []; for (let i = 0; i < n; i += passo) faixas.push(`<rect class="hit" x="${(x(i) - (W - E - P) / (n - 1) * passo / 2).toFixed(1)}" y="0" width="${((W - E - P) / (n - 1) * passo).toFixed(1)}" height="${H}" ${tip(`${J.dia(cens[0].pontos[i].data)}/${cens[0].pontos[i].data.slice(2, 4)}\n${cens.map((c) => `${c.nome}: ${J.fmt(c.pontos[i].v)}`).join('\n')}`)}/>`);
    const datas = [0, Math.round((n - 1) / 2), n - 1].map((i) => `<span>${J.dia(cens[0].pontos[i].data)}/${cens[0].pontos[i].data.slice(2, 4)}</span>`).join('');
    return `<div class="line cen"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Saldo projetado em três cenários">${grade}${linhas}${faixas.join('')}</svg><div class="xl">${datas}</div></div>`;
  };
  J.tracoCen = (id) => `<svg width="26" height="8" aria-hidden="true"><line x1="1" x2="25" y1="4" y2="4" stroke="${J.COR_CEN[id][0]}" stroke-width="2.5" stroke-dasharray="${J.COR_CEN[id][1]}"/></svg>`;

  /* Anel da saúde financeira */
  J.anel = (nota, tom, faixa) => { const R = 60, C = 2 * Math.PI * R, cor = tom === 'ok' ? 'var(--pos)' : tom === 'aviso' ? 'var(--gold)' : 'var(--neg)'; return `<div class="anel"><svg viewBox="0 0 150 150" role="img" aria-label="Nota ${nota} de 100, ${faixa}"><circle cx="75" cy="75" r="${R}" class="track" fill="none" stroke-width="12"/><circle cx="75" cy="75" r="${R}" fill="none" stroke="${cor}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(nota / 100 * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 75 75)"/></svg><div class="donut-c"><strong class="num">${nota}</strong><span>${faixa}</span></div></div>`; };

  /* Linha: evolução do saldo acumulado */
  J.linhaSaldo = (pontos, diario) => {
    if (pontos.length < 2) return J.vazioBox('Poucos dados para mostrar a evolução.', '', 'chart');
    const W = 560, H = 180, P = 18;
    const vals = pontos.map((p) => p.v), min = Math.min(0, ...vals), max = Math.max(1, ...vals);
    const x = (i) => P + i * (W - 2 * P) / (pontos.length - 1), y = (v) => H - P - (v - min) / (max - min || 1) * (H - 2 * P);
    const d = pontos.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' ');
    const area = `${d} L${x(pontos.length - 1).toFixed(1)} ${H - P} L${x(0).toFixed(1)} ${H - P} Z`;
    const zero = min < 0 ? `<line x1="${P}" x2="${W - P}" y1="${y(0)}" y2="${y(0)}" class="zero"/>` : '';
    /* dia a dia: sem bolinhas; cada dia tem uma faixa invisível que mostra o valor */
    const faixa = (W - 2 * P) / (pontos.length - 1);
    const dots = diario ? pontos.map((p, i) => `<rect class="hit" x="${(x(i) - faixa / 2).toFixed(1)}" y="0" width="${faixa.toFixed(1)}" height="${H}" ${tip(`${p.label}: ${J.fmt(p.v)}`)}/>`).join('') : pontos.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="5" class="pt" ${tip(`${p.label}: ${J.fmt(p.v)}`)}/>`).join('');
    return `<div class="line"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Evolução do saldo"><defs><linearGradient id="gArea" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#10B981" stop-opacity=".35"/><stop offset="1" stop-color="#10B981" stop-opacity="0"/></linearGradient></defs>${zero}<path d="${area}" fill="url(#gArea)"/><path d="${d}" class="ln" fill="none"/>${dots}</svg>
      <div class="xl">${pontos.map((p) => `<span>${p.curto}</span>`).join('')}</div></div>`;
  };

  /* Mapa de calor: gastos por dia do mês, em semanas. Tocar num dia abre a lista dele. */
  J.calor = (g, sel) => {
    const sem = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'], hoje = J.HOJE;
    const cels = Array.from({ length: g.inicio }, () => '<span></span>').join('') + g.dias.map((d) => `<button class="cal-d n${d.nivel}${d.data === hoje ? ' hoje' : ''}${d.dia === sel ? ' sel' : ''}" data-act="caldia" data-d="${d.dia}" aria-pressed="${d.dia === sel}" aria-label="${J.dia(d.data)}: ${d.total ? J.fmt(d.total) : 'sem gastos'}" ${tip(`${J.dia(d.data)}: ${d.total ? J.fmt(d.total) : 'sem gastos'}`)}>${d.dia}</button>`).join('');
    return `<div class="cal"><div class="cal-g cal-s" aria-hidden="true">${sem.map((s) => `<span>${s}</span>`).join('')}</div><div class="cal-g">${cels}</div>
      <div class="cal-l"><span>Menos</span>${[0, 1, 2, 3, 4].map((n) => `<i class="cal-d n${n}"></i>`).join('')}<span>Mais</span></div></div>`;
  };

  /* Colunas empilhadas: parcelas + fixos no cartão, mês a mês */
  J.colunasCompromisso = (lista) => {
    const H = 150, max = Math.max(1, ...lista.map((c) => c.total)), px = (v) => (v > 0 ? Math.max(3, Math.round(v / max * H)) : 0);
    return `<div class="bars emp" style="--H:${H}px">${lista.map((c) => `<div class="bcol" tabindex="0" ${tip(`${J.nomeMes(c.m)} · parcelas ${J.fmt(c.parcelas)} · fixos no cartão ${J.fmt(c.fixCartao)} · total ${J.fmt(c.total)}`)}>
        <div class="bpilha">${c.fixCartao ? `<i style="--h:${px(c.fixCartao)}px;background:var(--c-azul)"></i>` : ''}${c.parcelas ? `<i style="--h:${px(c.parcelas)}px;background:var(--gold)"></i>` : ''}</div><span class="bl${c.m === J.ui.mes ? ' on' : ''}">${J.curtoMes(c.m)}</span></div>`).join('')}</div>
      <div class="chart-leg"><span><i style="background:var(--gold)"></i>Parcelas</span><span><i style="background:var(--c-azul)"></i>Fixos no cartão</span></div>`;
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
  document.addEventListener('focusin', (e) => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) mostrar(el); else esconder(); });
  document.addEventListener('click', esconder);
  window.addEventListener('scroll', esconder, { passive: true });
})(window.J);
