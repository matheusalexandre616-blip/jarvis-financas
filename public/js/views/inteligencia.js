/* Jarvis Finance · Saúde financeira, Futuro financeiro e Radar de despesas */
'use strict';
(function (J) {
  const u = J.ui;
  /* ---- Saúde ---- */
  J.views.saude = () => {
    const s = J.saude(u.mes), hist = []; for (let i = 5; i >= 0; i--) { const x = J.saude(J.addMeses(u.mes, -i)); if (x.ok) hist.push({ label: J.nomeMes(x.m), curto: J.curtoMes(x.m), v: x.nota }); }
    const lista = (l, ic, tom) => (l.length ? `<ul class="fat">${l.map((i) => `<li><span class="${tom}">${J.svg(ic, 16)}</span><div><b>${i.nome}</b><small>${i.valor}${i.dica && tom !== 'v-in' ? `. ${i.dica}` : ''}</small></div></li>`).join('')}</ul>` : '<p class="muted pad-s">Nada por aqui.</p>');
    const topo = s.ok ? `<section class="card saude-h">${J.anel(s.nota, s.tom, s.faixa)}<div><h2>Sua saúde financeira está ${s.faixa.toLowerCase()}</h2><p class="muted">Nota de 0 a 100, calculada com ${s.usados} critérios e ${J.plural(s.meses, 'mês', 'meses')} de lançamentos. Não é score de crédito e ninguém além de você vê.</p>${s.pesam[0] ? `<p>O que mais melhoraria a nota agora: <b>${s.pesam[0].nome.toLowerCase()}</b>. ${s.pesam[0].dica}</p>` : '<p>Todos os critérios estão bem. Continue assim.</p>'}</div></section>`
      : J.secao('Ainda não dá para calcular', J.vazioBox('A nota precisa da sua renda do mês e de pelo menos 3 critérios com dados. Prefiro não mostrar um número sem base.', J.btn('Lançar renda', 'novo', { cls: 'sm', ic: 'plus', attrs: 'data-tipo="receita"' }), 'heart'));
    const tom = (n) => (n >= 70 ? 'var(--pos)' : n >= 40 ? 'var(--gold)' : 'var(--neg)');
    return `${topo}${s.ok ? `<div class="grid g2">${J.secao('Ajudam a nota', lista(s.ajudam, 'check', 'v-in'))}${J.secao('Pesam na nota', lista(s.pesam, 'alert', 'gold'))}</div>` : ''}
      ${J.secao('Como a nota é feita', `<ul class="crit">${s.itens.map((i) => `<li${i.nota == null ? ' class="off"' : ''}><div class="mini-row"><b>${i.nome}</b><b class="num">${i.nota == null ? 'fora da conta' : i.nota}</b></div>${i.nota == null ? '' : J.progresso(i.nota / 100, tom(i.nota))}<p class="sm">${i.valor} <span class="muted">· ideal: ${i.ref}</span></p><small class="muted">${i.como} ${i.nota == null ? 'Sem dados, o peso dele vai para os outros.' : `Vale ${Math.round(i.pesoReal)}% da nota.`}</small><button type="button" class="link" data-act="tab" data-tab="${i.ir}">Abrir ${J.TITULO[i.ir]}</button></li>`).join('')}</ul>`)}
      ${hist.length > 1 ? J.secao('Evolução da nota', J.linhaNota(hist)) : ''}`;
  };
  J.linhaNota = (l) => `<div class="bars nota" style="--H:120px">${l.map((p) => `<div class="bcol" tabindex="0" data-tip="${p.label}: ${p.v} de 100"><b class="num sm">${p.v}</b><div class="bpair"><i class="b b-in" style="--h:${Math.max(2, Math.round(p.v * 0.9))}px"></i></div><span class="bl">${p.curto}</span></div>`).join('')}</div>`;

  /* ---- Futuro ---- */
  u.futDias = 90; u.prem = J.PREMISSAS();
  const futR = () => {
    const f = J.futuro(u.futDias, u.prem), t = f.tot, linha = (rot, o, d) => `<tr><td><b>${rot}</b><small>${d}</small></td><td class="r num v-in">${o.ent ? J.fmt(o.ent) : '—'}</td><td class="r num v-out">${o.sai ? J.fmt(o.sai) : '—'}</td></tr>`;
    const meses = Object.keys(f.cenarios[0].fimMes);
    return `${J.linhasCenarios(f.cenarios)}<div class="grid g3 cens">${f.cenarios.map((c) => `<div class="box"><span class="lbl">${J.tracoCen(c.id)} ${c.nome}</span><b class="num ${c.final < 0 ? 'v-out' : ''}">${J.fmt(c.final)}</b><small class="muted">${c.desc}</small><small>${c.negativo ? `<span class="v-out">Fica negativo em ${J.dia(c.negativo.data)}</span>` : `Menor saldo: ${J.fmt(c.menor.v)} em ${J.dia(c.menor.data)}`}</small></div>`).join('')}</div>
      <h3 class="sub">O que é certo e o que é estimativa</h3><div class="tbl"><table class="t-prev"><thead><tr><th>Cenário esperado</th><th class="r">Entra</th><th class="r">Sai</th></tr></thead><tbody>${linha('Já lançado', t.lancado, 'contas, compras, parcelas e receitas com data')}${linha('Recorrente', t.recorrente, 'fixos que se repetem todo mês')}${linha('Estimado', t.estimado, f.media.meses ? `média de gasto variável de ${J.plural(f.media.meses, 'mês', 'meses')}: ${J.fmt(f.varMensal)} por mês` : u.prem.varMensal != null ? `gasto variável informado por você: ${J.fmt(f.varMensal)} por mês` : 'sem mês completo com gastos para tirar a média')}</tbody></table></div>
      ${meses.length > 2 ? `<h3 class="sub">Saldo no fim de cada mês ${J.est()}</h3><div class="tbl"><table class="t-prev"><thead><tr><th>Mês</th>${f.cenarios.map((c) => `<th class="r">${c.nome}</th>`).join('')}</tr></thead><tbody>${meses.map((m) => `<tr><td>${J.curtoMes(m)} ${m.slice(2, 4)}</td>${f.cenarios.map((c) => `<td class="r num ${c.fimMes[m] < 0 ? 'v-out' : ''}">${J.fmt(c.fimMes[m])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
      <p class="muted sm">Ponto de partida: ${J.fmt(f.inicio)}${f.temContas ? ', o saldo das suas contas hoje.' : ', o que entrou menos o que saiu neste mês. Cadastre suas contas para partir do saldo de verdade.'}${f.atrasadas ? ` ${J.plural(f.atrasadas, 'conta vencida entra', 'contas vencidas entram')} como saída hoje.` : ''}</p>`;
  };
  J.views.futuro = () => {
    const p = u.prem, faixa = (k, rot, min, max) => `<label class="fld fx"><span>${rot} <output>${p[k] > 0 ? '+' : ''}${p[k]}%</output></span><input type="range" min="${min}" max="${max}" step="1" value="${p[k]}" data-input="prem" name="${k}"></label>`, din = (k, rot, a) => J.campo(rot, `<input name="${k}" data-input="prem" data-money inputmode="numeric" placeholder="0,00" value="${p[k] ? J.fmtNum(p[k]) : ''}">${a ? `<small>${a}</small>` : ''}`);
    return `<div class="per-l">${J.seg('Horizonte', [[30, '30 dias'], [90, '3 meses'], [180, '6 meses'], [365, '12 meses']], u.futDias, 'futdias', 'rola')}${J.est()}</div>
      <div class="grid g2 g-side"><section class="card" id="fut-r" aria-live="polite">${futR()}</section>
      ${J.secao('Suas premissas', `<p class="muted sm">Mudam só o cenário alternativo, na hora. Nada é gravado nos seus lançamentos.</p><form class="form prem" data-form="nada">${faixa('renda', 'Renda recorrente', -50, 50)}${faixa('gasto', 'Gasto variável', -50, 50)}${din('extra', 'Renda extra por mês (R$)')}${din('corte', 'Cortar por mês (R$)', 'sai do gasto variável')}${din('compra', 'Uma compra nova (R$)')}${J.campo('Em quantas vezes', `<input name="vezes" type="number" min="1" max="48" inputmode="numeric" data-input="prem" value="${p.vezes}">`)}${J.campo('Gasto variável por mês (R$)', `<input name="varMensal" data-input="prem" data-money inputmode="numeric" placeholder="usar a minha média" value="${p.varMensal != null ? J.fmtNum(p.varMensal) : ''}"><small>vale para os três cenários</small>`, 'full')}</form>${J.btn('Zerar premissas', 'futzera', { cls: 'sm ghost', ic: 'undo' })}`)}</div>`;
  };
  J.digitou.prem = (el) => {
    const k = el.name, p = u.prem; if (el.type === 'range') { p[k] = +el.value; el.parentNode.querySelector('output').textContent = `${p[k] > 0 ? '+' : ''}${p[k]}%`; } else if (k === 'vezes') p.vezes = Math.min(48, Math.max(1, parseInt(el.value, 10) || 1)); else if (k === 'varMensal') p.varMensal = el.value ? J.parse(el.value) : null; else p[k] = J.parse(el.value);
    document.getElementById('fut-r').innerHTML = futR();
  };
  J.envios.nada = () => false;
  J.acoes.futdias = (b) => { u.futDias = +b.getAttribute('data-v'); };
  J.acoes.futzera = () => { u.prem = J.PREMISSAS(); };
  J.acoes.futprem = (b) => { u.prem = Object.assign(J.PREMISSAS(), JSON.parse(b.getAttribute('data-p') || '{}')); const d = +b.getAttribute('data-d'); u.futDias = [30, 90, 180, 365].find((x) => x >= d) || 365; J.ir('futuro'); return false; };

  /* ---- Radar ---- */
  const TIPOS = [['', 'Tudo'], ['venc', 'Vencimentos'], ['dup', 'Duplicidades'], ['aumento', 'Aumentos'], ['cresc', 'Categorias'], ['fora', 'Fora do padrão'], ['rec', 'Recorrentes']];
  J.views.radar = () => {
    const l = J.radar(), t = u.radTipo || '', c = J.cfgRadar(), v = l.filter((i) => !t || i.tipo === t), tem = TIPOS.filter((x) => !x[0] || l.some((i) => i.tipo === x[0]));
    const cards = v.map((i) => `<article class="card rad ${i.tom}"><span class="ni-ic">${J.svg(i.ic, 18)}</span><div><b>${J.esc(i.t)}</b><p>${J.esc(i.d)}</p><small class="muted">Por que apareceu: ${J.esc(i.origem)}</small><div class="w-steps">${i.chaves && i.chaves.length ? `<button type="button" class="btn sm ghost" data-act="ver" data-chaves="${i.chaves.join(',')}" data-rotulo="${J.esc(i.t)}">Ver lançamentos</button>` : ''}${i.recorrente ? `<button type="button" class="btn sm" data-act="recfixo" data-chave="${J.esc(i.recorrente)}">Tornar recorrente</button>` : ''}${i.tipo !== 'venc' ? `<button type="button" class="btn sm ghost" data-act="radign" data-r="${J.esc(i.id)}">Ignorar</button>` : ''}</div></div></article>`).join('');
    const num = (k, rot, min, max, suf) => `<label class="fld in-l"><span>${rot}</span><span><input type="number" min="${min}" max="${max}" step="${k === 'foraVezes' ? '0.5' : '1'}" inputmode="decimal" name="${k}" data-muda="radnum" value="${c[k]}"> ${suf}</span></label>`;
    const conf = `<div class="cfg">${J.tgl('venc', 'Contas vencidas e a vencer', c.venc, 'data-muda="radtg"')}${num('vencDias', 'Avisar com antecedência de', 0, 30, 'dias')}${J.tgl('dup', 'Lançamentos que parecem repetidos', c.dup, 'data-muda="radtg"')}${num('dupDias', 'Mesmo valor e nome em até', 0, 15, 'dias')}${J.tgl('aumento', 'Assinaturas e fixos que subiram', c.aumento, 'data-muda="radtg"')}${J.tgl('cresc', 'Categorias crescendo', c.cresc, 'data-muda="radtg"')}${num('crescPct', 'Avisar a partir de', 5, 300, '% acima da média')}${J.tgl('fora', 'Compras fora do padrão', c.fora, 'data-muda="radtg"')}${num('foraVezes', 'Quando passar de', 1.5, 10, 'vezes a média')}${J.tgl('rec', 'Cobranças que se repetem', c.rec, 'data-muda="radtg"')}</div>`;
    return `<div class="per-l">${J.seg('Tipo de alerta', tem, t, 'radtipo', 'rola')}</div>${cards ? `<div class="grid g2">${cards}</div>` : J.secao('Radar limpo', J.vazioBox('Nada fora do normal nos seus lançamentos agora.', '', 'radar'))}
      ${J.secao('O que o radar procura', conf + '<p class="muted sm">O radar só avisa. Ele nunca altera nem exclui um lançamento.</p>', c.ignorar.length ? `<button type="button" class="link" data-act="radrever">Rever ${J.plural(c.ignorar.length, 'ignorado', 'ignorados')}</button>` : '')}`;
  };
  Object.assign(J.acoes, { radtipo: (b) => { u.radTipo = b.getAttribute('data-v'); }, radign: (b) => { const s = J.foto(); J.cfgRadar().ignorar.push(b.getAttribute('data-r')); J.mudou('Ignorado.', s); return false; }, radrever: () => { J.cfgRadar().ignorar = []; J.salvar(); } });
  J.escolheu.radtg = (el) => { J.cfgRadar()[el.name] = el.checked; J.salvar(); J.render(); };
  J.escolheu.radnum = (el) => { const v = Math.min(+el.max, Math.max(+el.min, parseFloat(el.value) || +el.min)); J.cfgRadar()[el.name] = v; J.salvar(); J.render(); };
})(window.J);
