/* Jarvis Finance · Calendário financeiro: mês, semana, dia e próximos dias */
'use strict';
(function (J) {
  const u = J.ui; Object.assign(u, { calVis: 'mes', calData: J.HOJE, calProx: 7 });
  const SEM = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'], cor = (t) => J.TIPOS_EV[t][1];
  const attrs = (e) => (e.chave ? `data-act="detalhe" data-ch="${e.chave}"` : e.cartao ? `data-act="fatura" data-id="${e.cartao}" data-m="${e.m}"` : `data-act="metadet" data-id="${e.meta}"`);
  const linha = (e, comData) => `<li><button type="button" class="ev" ${attrs(e)}><i class="ev-c" style="background:${cor(e.tipo)}"></i><span><b>${J.esc(e.desc)}</b><small>${comData ? J.dia(e.data) + ' · ' : ''}${J.TIPOS_EV[e.tipo][0]}${e.sub ? ` · ${J.esc(e.sub)}` : ''}${e.ok ? ' · ' + (e.entrada ? 'recebido' : e.tipo === 'transf' ? 'feita' : e.tipo === 'meta' ? 'batida' : 'pago') : ''}</small></span><b class="num ${e.entrada ? 'v-in' : ''}">${e.entrada ? '+ ' : ''}${J.fmt(e.valor)}</b></button></li>`;
  /* total do dia: só o que mexe no caixa (compra no cartão conta na fatura; transferência e meta não contam) */
  const caixa = (l) => J.r2(l.reduce((a, e) => a + (e.entrada ? e.valor : e.conta && ['despesa', 'parcela', 'fatura'].indexOf(e.tipo) >= 0 ? -e.valor : 0), 0));
  const lista = (l, vazio, comData) => (l.length ? `<ul class="evs">${l.map((e) => linha(e, comData)).join('')}</ul>` : `<p class="muted pad-s">${vazio}</p>`);

  J.views.calendario = () => {
    const v = u.calVis, d = u.calData, m = d.slice(0, 7), titulo = v === 'mes' ? J.nomeMes(m) : v === 'dia' ? J.dataLonga(d) : `${J.dia(J.semanaDe(d).ini)} a ${J.dia(J.semanaDe(d).fim)}`;
    const topo = `<div class="cal-top">${J.seg('Visualização', [['mes', 'Mês'], ['semana', 'Semana'], ['dia', 'Dia']], v, 'calvis')}<div class="period" role="group" aria-label="Período"><button type="button" data-act="calnav" data-d="-1" aria-label="Anterior">${J.svg('prev', 18)}</button><span class="per-m">${titulo}</span><button type="button" data-act="calnav" data-d="1" aria-label="Próximo">${J.svg('next', 18)}</button></div>${d !== J.HOJE ? J.btn('Hoje', 'calhoje', { cls: 'sm ghost' }) : ''}</div>`;
    let corpo;
    if (v === 'mes') {
      const ini = J.semanaDe(m + '-01').ini, fim = J.semanaDe(J.dataNoMes(m, 31)).fim, evs = {}; J.eventos(ini, fim).forEach((e) => (evs[e.data] = evs[e.data] || []).push(e));
      let cel = ''; for (let x = ini; x <= fim; x = J.addDias(x, 1)) { const l = evs[x] || [], t = caixa(l), tipos = [...new Set(l.map((e) => e.tipo))]; cel += `<button type="button" class="cd${x.slice(0, 7) !== m ? ' fora' : ''}${x === J.HOJE ? ' hoje' : ''}${x === d ? ' sel' : ''}" data-act="caldata" data-v="${x}" aria-pressed="${x === d}" aria-label="${J.dataLonga(x)}: ${l.length ? J.plural(l.length, 'item', 'itens') : 'nada'}"><span class="cd-n">${+x.slice(8, 10)}</span><span class="cd-p">${tipos.slice(0, 4).map((k) => `<i style="background:${cor(k)}"></i>`).join('')}</span><span class="cd-e">${l.slice(0, 2).map((e) => `<span style="--c:${cor(e.tipo)}">${J.esc(e.desc)}</span>`).join('')}${l.length > 2 ? `<small>+${l.length - 2}</small>` : ''}</span>${t ? `<span class="cd-t num ${t > 0 ? 'v-in' : 'v-out'}">${J.dados.config.ocultar ? '••' : (t > 0 ? '+' : '−') + (Math.abs(t) >= 10000 ? Math.round(Math.abs(t) / 1000) + ' mil' : Math.round(Math.abs(t)).toLocaleString('pt-BR'))}</span>` : ''}</button>`; }
      const doDia = evs[d] || [];
      corpo = `<div class="grid g2 g-side"><section class="card"><div class="cgrid cab" aria-hidden="true">${SEM.map((s) => `<span>${s}</span>`).join('')}</div><div class="cgrid">${cel}</div><div class="chart-leg">${Object.keys(J.TIPOS_EV).map((k) => `<span><i style="background:${cor(k)}"></i>${J.TIPOS_EV[k][0]}</span>`).join('')}</div></section>
        ${J.secao(J.dataLonga(d).replace(/ de \d{4}$/, ''), lista(doDia, 'Nada neste dia.') + J.btn('Lançar neste dia', 'calnovo', { cls: 'sm ghost', ic: 'plus' }), doDia.length ? `<b class="num ${caixa(doDia) >= 0 ? 'v-in' : 'v-out'}">${J.fmt(caixa(doDia))}</b>` : '')}</div>`;
    } else if (v === 'semana') {
      const s = J.semanaDe(d), evs = J.eventos(s.ini, s.fim), dias = []; for (let i = 0; i < 7; i++) dias.push(J.addDias(s.ini, i));
      corpo = `<div class="csem">${dias.map((x, i) => { const l = evs.filter((e) => e.data === x), t = caixa(l); return `<section class="card${x === J.HOJE ? ' hoje' : ''}"><header class="card-h"><h2>${SEM[i]} ${J.dia(x)}</h2>${t ? `<b class="num sm ${t > 0 ? 'v-in' : 'v-out'}">${J.fmt(t)}</b>` : ''}</header>${lista(l, 'Nada')}</section>`; }).join('')}</div>`;
    } else { const l = J.eventos(d, d); corpo = J.secao(`${J.DIAS_SEMANA[new Date(d + 'T12:00').getDay()]}`, lista(l, 'Nada neste dia.') + J.btn('Lançar neste dia', 'calnovo', { cls: 'sm ghost', ic: 'plus' }), `<b class="num">${J.fmt(caixa(l))}</b>`); }
    const px = J.eventos(J.HOJE, J.addDias(J.HOJE, u.calProx)).filter((e) => !e.ok && e.tipo !== 'cartao' && e.tipo !== 'transf'), ent = J.r2(px.filter((e) => e.entrada).reduce((a, e) => a + e.valor, 0)), sai = J.r2(px.filter((e) => !e.entrada && e.tipo !== 'meta').reduce((a, e) => a + e.valor, 0));
    return `${topo}${corpo}${J.secao('O que vem por aí', `<p class="muted sm">A receber ${J.fmt(ent)} · a pagar ${J.fmt(sai)}</p>${lista(px, `Nada previsto nos próximos ${u.calProx} dias.`, true)}`, J.seg('Próximos dias', [[7, '7 dias'], [15, '15 dias'], [30, '30 dias']], u.calProx, 'calprox', 'mini-seg'))}`;
  };
  Object.assign(J.acoes, {
    calvis: (b) => { u.calVis = b.getAttribute('data-v'); }, caldata: (b) => { u.calData = b.getAttribute('data-v'); }, calhoje: () => { u.calData = J.HOJE; }, calprox: (b) => { u.calProx = +b.getAttribute('data-v'); },
    calnav: (b) => { const n = +b.getAttribute('data-d'), d = u.calData; u.calData = u.calVis === 'mes' ? J.dataNoMes(J.addMeses(d.slice(0, 7), n), +d.slice(8, 10)) : J.addDias(d, n * (u.calVis === 'semana' ? 7 : 1)); },
    calnovo: () => { u.modal = { nome: 'lanc', tipo: 'despesa', data: u.calData }; }
  });
})(window.J);
