/* Jarvis Finance · Assinaturas e recorrentes */
'use strict';
(function (J) {
  J.views.recorrentes = () => {
    const r = J.recorrentes(), renda = J.doMes(J.MES_ATUAL).totPrev;
    const linha = (x, extra, acoes) => `<li><span class="mov-ic" style="--c:${(J.CAT[x.cat] || J.CAT.outros).cor}">${J.svg('repeat', 16)}</span><div><b>${J.esc(x.desc)}</b><small>${extra}</small></div><b class="num">${J.fmt(x.valor)}</b>${acoes || ''}</li>`;
    const det = r.detectadas.length ? `<p class="muted sm">O Jarvis encontrou estas cobranças entre os seus gastos variáveis: uma por mês, em meses seguidos e com valor parecido. Confirme as que são fixas para elas entrarem sozinhas nos próximos meses.</p><ul class="bills rec-det">${r.detectadas.map((x) => linha(x, `${(J.CAT[x.cat] || J.CAT.outros).nome} · ${x.meses} meses seguidos · dia ${x.dia}${x.valor !== x.antes ? ` · ${x.valor > x.antes ? 'subiu' : 'caiu'} de ${J.fmt(x.antes)}` : ''}`,
      `<span class="rec-a"><button class="btn sm" data-act="recfixo" data-chave="${J.esc(x.chave)}">Tornar fixo</button><button class="btn sm ghost" data-act="recignora" data-chave="${J.esc(x.chave)}">Não é recorrente</button></span>`)).join('')}</ul>`
      : '<p class="muted pad-s">Nenhuma cobrança repetida entre os gastos variáveis. O Jarvis avisa aqui quando a mesma cobrança aparecer 3 meses seguidos (2, se for da categoria Assinaturas).</p>';
    const ign = (J.dados.config.recIgnorar || []).length;
    return `<div class="grid g4">
        ${J.kpi('Total fixo por mês', J.fmt(r.total), r.totDet ? `${J.fmt(r.totFixas)} cadastrados + ${J.fmt(r.totDet)} detectados` : `${r.fixas.length} gastos fixos cadastrados`, 'repeat', 'neg')}
        ${J.kpi('Só assinaturas', J.fmt(r.assinaturas), 'categoria Assinaturas, por mês', 'card', 'gold')}
        ${J.kpi('Em um ano', J.fmt(J.r2(r.total * 12)), 'estimativa: total do mês × 12', 'calendar', '')}
        ${J.kpi('Peso na renda', renda ? J.pct(r.total / renda * 100) : '—', renda ? 'da renda prevista neste mês' : 'lance a renda do mês', 'trend', '')}
      </div>
      ${J.secao('Detectados pelo Jarvis <em class="est">confirme</em>', det, ign ? `<button class="link" data-act="recreset">Rever ${ign} ${ign === 1 ? 'ignorado' : 'ignorados'}</button>` : '')}
      ${J.secao('Fixos cadastrados', r.fixas.length ? `<ul class="bills">${r.fixas.map((f) => linha(f, `${(J.CAT[f.cat] || J.CAT.outros).nome} · todo dia ${+f.data.slice(8, 10)} · ${J.esc(f.pag)}`, J.icBtn('edit', `Editar ${f.desc}`, 'editar', `data-ch="f${f.fid}:${J.MES_ATUAL}"`))).join('')}</ul>` : J.vazioBox('Nenhum gasto fixo ativo neste mês.'), J.btn('Nova recorrente', 'novo', { cls: 'sm', ic: 'plus', attrs: 'data-tipo="recorrente"' }))}`;
  };

  const achar = (b) => J.detectarRecorrentes().find((r) => r.chave === b.getAttribute('data-chave'));
  Object.assign(J.acoes, {
    recfixo: (b) => { const r = achar(b); if (!r) return true; const snap = J.foto(), f = J.tornarFixo(r); J.registrar('criou', 'fixas', f); J.mudou(`${r.desc} entra sozinho a partir de ${J.nomeMes(f.inicio).toLowerCase()}.`, snap); return false; },
    recignora: (b) => { const snap = J.foto(), c = J.dados.config; c.recIgnorar = (c.recIgnorar || []).concat(b.getAttribute('data-chave')); J.mudou('Não vou mais sugerir essa cobrança.', snap); return false; },
    recreset: () => { J.dados.config.recIgnorar = []; J.salvar(); }
  });
})(window.J);
