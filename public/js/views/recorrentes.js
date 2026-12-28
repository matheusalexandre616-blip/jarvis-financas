/* Jarvis Finanças · Assinaturas e recorrentes, e o painel de lançamento rápido */
'use strict';
(function (J) {
  J.views = J.views || {};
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
      ${J.secao('Fixos cadastrados', r.fixas.length ? `<ul class="bills">${r.fixas.map((f) => linha(f, `${(J.CAT[f.cat] || J.CAT.outros).nome} · todo dia ${+f.data.slice(8, 10)} · ${J.esc(f.pag)}`, `<button class="icon-btn sm" data-act="editfix" data-id="${f.fid}" aria-label="Editar ${J.esc(f.desc)}">${J.svg('edit', 16)}</button>`)).join('')}</ul>` : J.vazioBox('Nenhum gasto fixo ativo neste mês.'), '<button class="link" data-act="tab" data-tab="despesas">Ver em Despesas</button>')}`;
  };

  /* Lançamento rápido: frase escrita ou falada, com a mesma confirmação do Assistente, e atalhos para o formulário */
  J.painelRapido = () => {
    const u = J.ui, tipos = [['despesa', 'Despesa', 'up'], ['receita', 'Receita', 'down'], ['parcelado', 'Parcelado', 'layers']];
    const corpo = u.pendente ? J.cartaoPendente() : `<form class="ask" data-form="rapido" autocomplete="off"><input name="q" placeholder="${u.ouvindo ? 'Ouvindo… pode falar' : 'Ex.: gastei 45 no mercado'}" aria-label="Escreva o lançamento"><button type="button" class="mic${u.ouvindo ? ' on' : ''}" data-act="voz" aria-pressed="${!!u.ouvindo}" aria-label="${u.ouvindo ? 'Parar de ouvir' : 'Falar o lançamento'}">${J.svg('mic', 20, 2)}</button><button type="submit" aria-label="Enviar">${J.svg('send', 18, 2.2)}</button></form>
      ${u.ouvindo ? '<p class="voz-status" role="status" aria-live="polite">Ligando o microfone…</p>' : `<p class="muted sm">${u.vozErro ? `<b class="voz-erro">${J.esc(u.vozErro)}</b>` : J.vozDitado ? 'Toque no microfone daqui e depois no microfone do teclado para ditar. Você confere antes de salvar.' : 'Escreva ou fale do seu jeito. Você confere antes de salvar.'}</p>`}
      <span class="lbl">Ou preencha o formulário</span><div class="rap-g">${tipos.map((t) => `<button data-act="novo" data-tipo="${t[0]}"><span class="kpi-ic ${t[0] === 'receita' ? 'pos' : t[0] === 'despesa' ? 'neg' : 'gold'}">${J.svg(t[2], 18)}</span>${t[1]}</button>`).join('')}</div>`;
    return `<div class="scrim show" data-act="fechar"></div><div class="modal rapido" role="dialog" aria-modal="true" aria-labelledby="m-t"><header><h2 id="m-t">Lançamento rápido</h2><button class="icon-btn sm" data-act="fechar" aria-label="Fechar">${J.svg('x', 18)}</button></header>${corpo}</div>`;
  };
})(window.J);
