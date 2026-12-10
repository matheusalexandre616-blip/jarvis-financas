/* Jarvis Finanças · Lançamentos, Receitas, Despesas e o formulário de novo lançamento */
'use strict';
(function (J) {
  J.views = J.views || {};
  const POR_PAGINA = 10;

  const tipoDe = (t) => (t.origem === 'receita' || t.kind === 'rec' ? 'receita' : t.origem === 'fixa' ? 'fixa' : t.origem === 'parcela' ? 'parcela' : 'variavel');
  const acoes = (t) => {
    const tp = tipoDe(t);
    if (tp === 'receita') return `<button class="icon-btn sm" data-act="receber" data-id="${t.fixa ? t.fid : t.id}" data-fixa="${t.fixa ? 1 : 0}" aria-label="Informar valor recebido" title="Informar valor recebido">${J.svg('edit', 16)}</button>` +
      (t.fixa ? `<button class="icon-btn sm" data-act="endfix" data-id="${t.fid}" aria-label="Encerrar receita fixa" title="Encerrar a partir deste mês">${J.svg('x', 16)}</button>` : `<button class="icon-btn sm" data-act="del" data-k="receitas" data-id="${t.id}" aria-label="Excluir" title="Excluir">${J.svg('trash', 16)}</button>`);
    if (tp === 'fixa') return `<button class="icon-btn sm" data-act="editfix" data-id="${t.fid}" aria-label="Editar valor e vencimento" title="Editar valor e vencimento">${J.svg('edit', 16)}</button><button class="icon-btn sm" data-act="endfix" data-id="${t.fid}" aria-label="Encerrar gasto fixo" title="Encerrar a partir deste mês">${J.svg('x', 16)}</button>`;
    if (tp === 'parcela') return `<button class="icon-btn sm" data-act="del" data-k="parcelas" data-id="${t.pid}" aria-label="Excluir compra parcelada" title="Excluir compra parcelada">${J.svg('trash', 16)}</button>`;
    return `<button class="icon-btn sm" data-act="del" data-k="despesas" data-id="${t.id}" aria-label="Excluir" title="Excluir">${J.svg('trash', 16)}</button>`;
  };

  /* Tabela completa de movimentações */
  J.tabelaMov = (lista, comAcoes) => {
    if (!lista.length) return J.vazioBox('Nenhum lançamento encontrado.');
    return `<div class="tbl"><table class="t-mov"><thead><tr><th>Descrição</th><th>Categoria</th><th>Data</th><th>Tipo</th><th>Conta</th><th class="r">Valor</th><th class="r">Status</th>${comAcoes ? '<th class="r"><span class="sr">Ações</span></th>' : ''}</tr></thead><tbody>${lista.map((t) => {
      const rec = tipoDe(t) === 'receita', c = rec ? null : (J.CAT[t.cat] || J.CAT.outros);
      const tipo = rec ? (t.fixa ? 'Receita fixa' : 'Receita') : t.origem === 'fixa' ? 'Despesa fixa' : t.origem === 'parcela' ? `Parcela ${t.i}/${t.n}` : 'Despesa variável';
      return `<tr>
        <td data-l="Descrição"><div class="mov">${rec ? `<span class="mov-ic" style="--c:var(--pos)">${J.svg('down', 16)}</span>` : J.btnPago(t)}<span class="mov-t"><b>${J.esc(t.desc)}</b></span></div></td>
        <td data-l="Categoria">${rec ? J.esc(t.tipo) : `<button class="cat-tag" data-act="cat" data-cat="${c.id}"><i class="dot" style="background:${c.cor}"></i>${c.nome}</button>`}</td>
        <td data-l="Data">${J.dia(t.data)}</td><td data-l="Tipo">${tipo}</td><td data-l="Conta">${J.esc(t.pag || '')}</td>
        <td data-l="Valor" class="r">${rec ? `<span class="num v-in">${J.fmt(t.recebido)}</span>${t.recebido !== t.valor ? `<small class="muted"> de ${J.fmt(t.valor)}</small>` : ''}` : `<span class="num v-out">${J.fmt(t.valor)}</span>`}</td>
        <td data-l="Status" class="r">${rec ? J.statusRec(t) : J.statusDesp(t)}</td>
        ${comAcoes ? `<td class="r acts">${acoes(t)}</td>` : ''}</tr>`;
    }).join('')}</tbody></table></div>`;
  };

  /* ---- Lançamentos ---- */
  J.filtrarMov = () => {
    const k = J.doMes(J.ui.mes), f = J.ui.filtro, q = f.q.trim().toLowerCase();
    return k.rec.concat(k.desp).filter((t) => {
      const tp = tipoDe(t);
      if (f.tipo === 'receita' && tp !== 'receita') return false;
      if (f.tipo === 'despesa' && tp === 'receita') return false;
      if (f.tipo && ['fixa', 'variavel', 'parcela'].indexOf(f.tipo) >= 0 && tp !== f.tipo) return false;
      if (f.cat && t.cat !== f.cat) return false;
      if (f.conta && t.pag !== f.conta) return false;
      if (f.status === 'pago' && !(tp === 'receita' ? t.recebido >= t.valor : t.pago)) return false;
      if (f.status === 'pendente' && (tp === 'receita' ? t.recebido >= t.valor : t.pago)) return false;
      if (q && (t.desc + ' ' + (t.pag || '') + ' ' + (t.tipo || '') + ' ' + (t.cat ? J.CAT[t.cat].nome : '')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(J.porData);
  };
  J.tabelaLanc = () => {
    const lista = J.filtrarMov(), f = J.ui.filtro, paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
    if (f.pag > paginas) f.pag = paginas;
    const pagina = lista.slice((f.pag - 1) * POR_PAGINA, f.pag * POR_PAGINA);
    const entrada = J.r2(lista.filter((t) => tipoDe(t) === 'receita').reduce((a, t) => a + t.recebido, 0)), saida = J.soma(lista.filter((t) => tipoDe(t) !== 'receita'));
    return `<div class="tbl-sum"><span>${lista.length} lançamentos</span><span>Entradas <b class="num v-in">${J.fmt(entrada)}</b></span><span>Saídas <b class="num v-out">${J.fmt(saida)}</b></span></div>${J.tabelaMov(pagina, true)}
      ${paginas > 1 ? `<div class="pager"><button class="icon-btn sm" data-act="pag" data-d="-1" ${f.pag <= 1 ? 'disabled' : ''} aria-label="Página anterior">${J.svg('prev', 16)}</button><span>Página ${f.pag} de ${paginas}</span><button class="icon-btn sm" data-act="pag" data-d="1" ${f.pag >= paginas ? 'disabled' : ''} aria-label="Próxima página">${J.svg('next', 16)}</button></div>` : ''}`;
  };
  J.views.lancamentos = () => {
    const f = J.ui.filtro, k = J.doMes(J.ui.mes);
    const contas = []; k.rec.concat(k.desp).forEach((t) => { if (t.pag && contas.indexOf(t.pag) < 0) contas.push(t.pag); });
    const filtros = `<div class="filters">
      <label class="search">${J.svg('search', 18)}<input data-input="q" value="${J.esc(f.q)}" placeholder="Buscar descrição, conta ou categoria" aria-label="Buscar lançamentos"></label>
      <select data-filtro="tipo" aria-label="Tipo">${J.opts([{ id: '', nome: 'Todos os tipos' }, { id: 'receita', nome: 'Receitas' }, { id: 'despesa', nome: 'Todas as despesas' }, { id: 'fixa', nome: 'Despesas fixas' }, { id: 'variavel', nome: 'Despesas variáveis' }, { id: 'parcela', nome: 'Parcelas' }], f.tipo)}</select>
      <select data-filtro="cat" aria-label="Categoria">${J.opts([{ id: '', nome: 'Todas as categorias' }].concat(J.CATS), f.cat)}</select>
      <select data-filtro="conta" aria-label="Conta">${J.opts([{ id: '', nome: 'Todas as contas' }].concat(contas.map((c) => ({ id: c, nome: c }))), f.conta)}</select>
      <select data-filtro="status" aria-label="Status">${J.opts([{ id: '', nome: 'Qualquer status' }, { id: 'pago', nome: 'Pago / recebido' }, { id: 'pendente', nome: 'Pendente' }], f.status)}</select>
      ${f.q || f.tipo || f.cat || f.conta || f.status ? `<button class="link" data-act="limpar">Limpar filtros</button>` : ''}
    </div>`;
    return `<section class="card">${filtros}<div id="tabela-lanc">${J.tabelaLanc()}</div></section>`;
  };

  /* ---- Receitas ---- */
  J.views.receitas = () => {
    const k = J.doMes(J.ui.mes), ant = J.doMes(J.addMeses(J.ui.mes, -1));
    const porTipo = J.TIPOS_REC.map((t) => { const l = k.rec.filter((r) => r.tipo === t); return { t, rec: J.somaRec(l), prev: J.soma(l) }; }).filter((x) => x.prev || x.rec).sort((a, b) => b.prev - a.prev);
    return `<div class="grid g4">
        ${J.kpi('Previsto no mês', J.fmt(k.totPrev), `${k.rec.length} receitas`, 'calendar', '')}
        ${J.kpi('Recebido', J.fmt(k.totRec), J.delta(ant.rec.length ? J.variacao(k.totRec, ant.totRec) : null), 'down', 'pos')}
        ${J.kpi('Falta receber', J.fmt(k.aReceber), k.aReceber ? 'ainda não entrou' : 'tudo recebido', 'clock', 'gold')}
        ${J.kpi('Receitas fixas', J.fmt(J.soma(k.rec.filter((r) => r.fixa))), 'repetem todo mês', 'calendar', '')}
      </div>
      <div class="grid g2 g-side">
        ${J.secao('Receitas do mês', J.tabelaMov(k.rec.slice().sort(J.porData), true), '<button class="btn sm" data-act="novo" data-tipo="receita">' + J.svg('plus', 16, 2.2) + ' Nova receita</button>')}
        ${J.secao('De onde vem o dinheiro', porTipo.length ? porTipo.map((x) => `<div class="bar-row"><div class="mini-row"><span>${x.t}</span><span class="num"><b>${J.fmt(x.rec)}</b> <small class="muted">/ ${J.fmt(x.prev)}</small></span></div>${J.progresso(x.prev ? x.rec / x.prev : 0)}</div>`).join('') : J.vazioBox('Nenhuma receita neste mês.'))}
      </div>`;
  };

  /* ---- Despesas ---- */
  J.views.despesas = () => {
    const k = J.doMes(J.ui.mes), ant = J.doMes(J.addMeses(J.ui.mes, -1));
    const fixasAtivas = J.dados.fixas.filter((f) => f.kind === 'desp' && f.inicio <= J.ui.mes && (!f.fim || f.fim >= J.ui.mes));
    return `<div class="grid g4">
        ${J.kpi('Despesas fixas', J.fmt(k.totFix), `${k.fix.length} compromissos`, 'calendar', 'neg')}
        ${J.kpi('Despesas variáveis', J.fmt(k.totVar), J.delta(ant.rec.length ? J.variacao(k.totVar, ant.totVar) : null, true), 'up', 'neg')}
        ${J.kpi('Parcelas do mês', J.fmt(k.totParc), `${k.parc.length} compras parceladas`, 'layers', '')}
        ${J.kpi('Pendente', J.fmt(k.totPend), `${k.pend.length} contas a pagar`, 'clock', 'gold')}
      </div>
      ${J.secao('Despesas do mês', J.tabelaMov(k.desp.slice().sort(J.porData), true), '<button class="btn sm" data-act="novo" data-tipo="despesa">' + J.svg('plus', 16, 2.2) + ' Nova despesa</button>')}
      ${J.secao('Gastos fixos cadastrados', fixasAtivas.length ? `<ul class="bills">${fixasAtivas.map((f) => `<li><span class="mov-ic" style="--c:${J.CAT[f.cat].cor}">${J.svg('calendar', 16)}</span><div><b>${J.esc(f.desc)}</b><small>${J.CAT[f.cat].nome} · ${J.esc(f.pag || '')} · todo dia ${f.dia} · desde ${J.nomeMes(f.inicio).toLowerCase()}</small></div><b class="num">${J.fmt(f.valor)}</b><span class="acts"><button class="icon-btn sm" data-act="editfix" data-id="${f.id}" aria-label="Editar ${J.esc(f.desc)}">${J.svg('edit', 16)}</button><button class="icon-btn sm" data-act="endfix" data-id="${f.id}" aria-label="Encerrar ${J.esc(f.desc)}">${J.svg('x', 16)}</button></span></li>`).join('')}</ul>` : J.vazioBox('Nenhum gasto fixo ativo neste mês.'), '<span class="muted sm">Editar muda o valor para todos os meses</span>')}`;
  };

  /* ---- Formulário de novo lançamento (painel) ---- */
  J.modal = () => {
    const md = J.ui.modal; if (!md) return '';
    const t = md.tipo || 'despesa', hoje = J.dataPadrao(J.ui.mes);
    const seg = [['despesa', 'Despesa'], ['receita', 'Receita'], ['parcelado', 'Parcelado']].map((s) => `<button type="button" class="${t === s[0] ? 'on' : ''}" data-act="mtipo" data-tipo="${s[0]}" aria-pressed="${t === s[0]}">${s[1]}</button>`).join('');
    let campos = '';
    if (t === 'despesa') campos = J.campo('Descrição', J.inp('desc', 'required placeholder="Ex.: Supermercado, aluguel" autocomplete="off"'), 'full') + J.campo('Valor (R$)', J.money('valor', null, true)) + J.campo('Categoria', `<select name="cat">${J.opts(J.CATS, 'alimentacao')}</select>`) + J.campo('Data / vencimento', `<input name="data" type="date" value="${hoje}">`) + J.campo('Conta ou cartão', J.selConta('pag')) +
      `<label class="tgl"><input type="checkbox" name="pago" checked><span>Já está pago</span></label><label class="tgl"><input type="checkbox" name="fixa"><span>Repete todo mês (despesa fixa)</span></label>`;
    else if (t === 'receita') campos = J.campo('Descrição', J.inp('desc', 'required placeholder="Ex.: Salário, 13º, freelance" autocomplete="off"'), 'full') + J.campo('Valor previsto (R$)', J.money('valor', null, true)) + J.campo('Valor recebido (R$)', J.money('recebido') + '<small>Em branco = recebido por inteiro</small>') + J.campo('Tipo', `<select name="tipo">${J.opts(J.TIPOS_REC, 'Salário')}</select>`) + J.campo('Data', `<input name="data" type="date" value="${hoje}">`) + J.campo('Conta', J.selConta('pag')) +
      `<label class="tgl"><input type="checkbox" name="fixa"><span>Repete todo mês (receita fixa)</span></label>`;
    else campos = J.campo('Item / compra', J.inp('desc', 'required placeholder="Ex.: Geladeira" autocomplete="off"'), 'full') + J.campo('Valor total (R$)', J.money('valor', null, true)) + J.campo('Nº de parcelas', '<input name="n" type="number" min="1" max="72" value="2">') + J.campo('1ª parcela em', `<input name="inicio" type="month" value="${J.ui.mes}">`) + J.campo('Cartão ou conta', J.selConta('pag', J.dados.cartoes[0] ? J.dados.cartoes[0].nome : 'Cartão de crédito')) + J.campo('Categoria', `<select name="cat">${J.opts(J.CATS, 'outros')}</select>`);
    return `<div class="scrim show" data-act="fechar"></div><div class="modal" role="dialog" aria-modal="true" aria-labelledby="m-t"><header><h2 id="m-t">Novo lançamento</h2><button class="icon-btn sm" data-act="fechar" aria-label="Fechar">${J.svg('x', 18)}</button></header>
      <div class="seg" role="group" aria-label="Tipo de lançamento">${seg}</div>
      <form class="form" data-form="novo" data-tipo="${t}" autocomplete="off">${campos}<div class="m-act"><button type="button" class="btn ghost" data-act="fechar">Cancelar</button><button class="btn" type="submit">Salvar lançamento</button></div></form></div>`;
  };
})(window.J);
