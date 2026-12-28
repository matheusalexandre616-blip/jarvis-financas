/* Jarvis Finance · Extrato (busca e filtros), Receitas e Despesas */
'use strict';
(function (J) {
  const u = J.ui, POR_PAGINA = 25;
  J.tipoDe = (t) => (t.origem === 'transf' ? 'transferencia' : J.ehRec(t) ? 'receita' : t.origem === 'fixa' ? 'fixa' : t.origem === 'parcela' ? 'parcela' : 'variavel');
  const nomeDia = (d) => { const n = J.diasAte(d); return n === 0 ? 'Hoje' : n === -1 ? 'Ontem' : n === 1 ? 'Amanhã' : `${J.DIAS_SEMANA[new Date(d + 'T12:00').getDay()].replace('-feira', '')}, ${+d.slice(8, 10)} de ${J.MESES[+d.slice(5, 7) - 1].toLowerCase()}${d.slice(0, 4) !== J.HOJE.slice(0, 4) ? ` de ${d.slice(0, 4)}` : ''}`; };

  /* Lista de lançamentos agrupada por dia. Tocar abre o detalhe. */
  J.linhaMov = (t) => {
    const tp = J.tipoDe(t), rec = tp === 'receita', tr = tp === 'transferencia', c = rec || tr ? null : J.CAT[t.cat], ch = J.chaveMov(t);
    const sub = [tr ? '' : rec ? t.tipo : c.nome, tr ? t.pag : t.pag, t.ident && t.ident !== t.desc ? t.ident : ''].filter(Boolean).map(J.esc).join(' · ');
    const tag = t.parcela ? `${t.i}/${t.n}` : t.fixa ? 'fixo' : '';
    return `<li class="mv">${rec || tr ? `<span class="mov-ic" style="--c:${rec ? 'var(--posTx)' : 'var(--tx2)'}">${J.svg(rec ? 'down' : 'swap', 16)}</span>` : J.btnPago(t)}
      <button type="button" class="mv-b" data-act="detalhe" data-ch="${ch}"><span class="mv-t"><b>${J.esc(t.desc)}${tag ? ` <em class="tag">${tag}</em>` : ''}${t.anx ? ` <span class="mv-anx" title="Tem anexo">${J.svg('clip', 13)}</span>` : ''}</b><small>${c ? `<i class="dot" style="background:${c.cor}"></i>` : ''}${sub}</small></span>
      <span class="mv-v"><b class="num ${tr ? '' : rec ? 'v-in' : ''}">${tr ? '' : rec ? '+ ' : '− '}${J.fmt(rec ? t.recebido || t.valor : t.valor)}</b>${tr ? J.pill('Transferência', 'neutro') : rec ? J.statusRec(t) : J.statusDesp(t)}</span></button>
      <span class="mv-a">${J.icBtn('edit', `Editar ${t.desc}`, 'editar', `data-ch="${ch}"`)}${J.icBtn('copy', `Duplicar ${t.desc}`, 'duplicar', `data-ch="${ch}"`)}${J.icBtn('trash', `Excluir ${t.desc}`, 'excluir', `data-ch="${ch}"`)}</span></li>`;
  };
  J.linhasMov = (lista, op) => {
    op = op || {}; if (!lista.length) return J.vazioBox(op.vazio || 'Nenhum lançamento encontrado.', op.acao, 'search');
    if (op.semDias) return `<ul class="mvs">${lista.map(J.linhaMov).join('')}</ul>`;
    const dias = []; lista.forEach((t) => { let g = dias[dias.length - 1]; if (!g || g.d !== t.data) { g = { d: t.data, l: [] }; dias.push(g); } g.l.push(t); });
    return dias.map((g) => `<div class="mv-d"><h3>${nomeDia(g.d)}</h3><ul class="mvs">${g.l.map(J.linhaMov).join('')}</ul></div>`).join('');
  };

  /* ---- filtros ---- */
  J.intervaloFiltro = () => {
    const f = u.filtro, m = u.mes, per = f.per, fx = J.faixaDados();
    if (f.chaves) return null;
    if (per === 'livre') return { ini: f.de || fx.ini + '-01', fim: f.ate || J.dataNoMes(fx.fim, 31) };
    if (per === 'tudo') return { ini: fx.ini + '-01', fim: J.dataNoMes(fx.fim, 31) };
    const n = { '3m': 2, '6m': 5, '12m': 11 }[per] || 0;
    return { ini: (per === 'ano' ? m.slice(0, 4) + '-01' : J.addMeses(m, -n)) + '-01', fim: J.dataNoMes(per === 'ano' ? m.slice(0, 4) + '-12' : m, 31) };
  };
  J.filtrarMov = () => {
    const f = u.filtro, iv = J.intervaloFiltro(), min = J.parse(f.min), max = J.parse(f.max);
    const base = f.chaves ? f.chaves.map((c) => { const o = J.itemDe(c); return o && o.mov; }).filter(Boolean) : iv.ini <= iv.fim ? J.movimentos(iv.ini, iv.fim) : [];
    return base.filter((t) => {
      const tp = J.tipoDe(t), feito = tp === 'transferencia' || (tp === 'receita' ? t.recebido >= t.valor : t.pago);
      if (f.tipo === 'despesa' ? tp === 'receita' || tp === 'transferencia' : f.tipo && tp !== f.tipo) return false;
      if (f.cat && !(t.cat === f.cat || (t.cat && J.CAT[t.cat].pai === f.cat))) return false;
      if (f.conta && !(t.pag === f.conta || t.de === f.conta || t.para === f.conta)) return false;
      if (f.forma && (t.forma || '') !== (f.forma === '-' ? '' : f.forma)) return false;
      if (f.ident && J.semAcento(t.ident || 'Não informado') !== J.semAcento(f.ident)) return false;
      if (f.status && (f.status === 'pago') !== !!feito) return false;
      if (min && t.valor < min) return false; if (max && t.valor > max) return false;
      return J.casaBusca(t, f.q);
    }).sort((a, b) => J.porData(a, b) || String(b.id).localeCompare(String(a.id), 'pt-BR', { numeric: true }));
  };
  const ativos = () => { const f = u.filtro; return ['tipo', 'cat', 'conta', 'forma', 'ident', 'status', 'min', 'max'].filter((k) => f[k]).length; };
  J.tabelaLanc = () => {
    const lista = J.filtrarMov(), f = u.filtro, vis = lista.slice(0, f.pag * POR_PAGINA);
    const ent = J.somaRec(lista.filter(J.ehRec)), sai = J.soma(lista.filter((t) => J.tipoDe(t) !== 'receita' && t.origem !== 'transf'));
    const temFiltro = f.q || ativos() || f.chaves;
    return `<div class="tbl-sum"><span>${J.plural(lista.length, 'lançamento', 'lançamentos')}</span><span>Entradas <b class="num v-in">${J.fmt(ent)}</b></span><span>Saídas <b class="num v-out">${J.fmt(sai)}</b></span><span>Resultado <b class="num">${J.fmt(ent - sai)}</b></span></div>
      ${J.linhasMov(vis, { vazio: temFiltro ? 'Nada combina com esses filtros.' : 'Nenhum lançamento neste período.', acao: temFiltro ? J.btn('Limpar filtros', 'limpar', { cls: 'sm ghost' }) : J.btn('Adicionar', 'mais', { cls: 'sm', ic: 'plus' }) })}
      ${lista.length > vis.length ? `<div class="pager">${J.btn(`Mostrar mais ${Math.min(POR_PAGINA, lista.length - vis.length)} de ${lista.length - vis.length}`, 'pag', { cls: 'ghost sm' })}</div>` : ''}`;
  };
  J.views.lancamentos = () => {
    const f = u.filtro, fx = J.faixaDados(), D = J.dados;
    const contas = [...new Set([].concat(...J.mesesDe(fx.ini, fx.fim).map((m) => { const k = J.doMes(m); return k.rec.concat(k.desp).map((t) => t.pag); }), D.transferencias.map((t) => t.de), D.transferencias.map((t) => t.para)).filter(Boolean))].sort();
    const idents = [...new Set(D.despesas.concat(D.receitas, D.fixas, D.parcelas).map((x) => x.ident).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const sel = (k, rot, ops) => J.campo(rot, `<select data-filtro="${k}">${J.opts(ops, f[k])}</select>`), n = ativos();
    const pers = [['mes', 'Mês']].concat(J.PERIODOS.slice(1), [['tudo', 'Tudo'], ['livre', 'Datas']]);
    const cx = f.chaves ? `<div class="fx-alert info">${J.svg('search', 20)}<div><b>${J.esc(f.rotulo || 'Lançamentos selecionados')}</b><p>Mostrando só os lançamentos ligados ao que você tocou.</p></div>${J.btn('Ver tudo', 'limpar', { cls: 'sm ghost' })}</div>` : '';
    const painel = u.filtroAberto ? `<div class="form filtro-p">
        ${sel('tipo', 'Tipo', [['', 'Todos'], ['receita', 'Receitas'], ['despesa', 'Todas as despesas'], ['fixa', 'Despesas recorrentes'], ['variavel', 'Despesas variáveis'], ['parcela', 'Parcelas'], ['transferencia', 'Transferências']])}
        ${sel('cat', 'Categoria', [['', 'Todas']].concat(J.CATS.map((c) => [c.id, c.nome])))}
        ${sel('conta', 'Conta ou cartão', [['', 'Todas']].concat(contas.map((c) => [c, c])))}
        ${sel('forma', 'Forma de pagamento', [['', 'Todas']].concat(J.FORMAS.map((c) => [c, c]), [['-', 'Não informada']]))}
        ${sel('ident', 'Identificação', [['', 'Todas']].concat(idents.map((c) => [c, c])))}
        ${sel('status', 'Situação', [['', 'Qualquer'], ['pago', 'Pago ou recebido'], ['pendente', 'Pendente']])}
        ${J.campo('Valor mínimo', `<input data-filtro="min" data-money inputmode="numeric" placeholder="0,00" value="${f.min}">`)}${J.campo('Valor máximo', `<input data-filtro="max" data-money inputmode="numeric" placeholder="0,00" value="${f.max}">`)}
      </div>` : '';
    return `${cx}<section class="card ext"><div class="filters"><label class="search">${J.svg('search', 18)}<input data-input="q" type="search" value="${J.esc(f.q)}" placeholder="Nome, loja, categoria ou valor" aria-label="Buscar lançamentos"></label>
        <button type="button" class="btn ghost${n ? ' tem' : ''}" data-act="filtros" aria-expanded="${!!u.filtroAberto}">${J.svg('sliders', 18)} Filtros${n ? ` (${n})` : ''}</button></div>
      ${f.chaves ? '' : J.seg('Período', pers, f.per, 'fper', 'rola')}${f.per === 'livre' && !f.chaves ? `<div class="form">${J.campo('De', `<input type="date" data-filtro="de" value="${f.de}">`)}${J.campo('Até', `<input type="date" data-filtro="ate" value="${f.ate}">`)}</div>` : ''}${painel}
      ${n || f.q ? '<button type="button" class="link" data-act="limpar">Limpar busca e filtros</button>' : ''}<div id="tabela-lanc" aria-live="polite">${J.tabelaLanc()}</div></section>`;
  };
  J.acoes.filtros = () => { u.filtroAberto = !u.filtroAberto; };
  J.acoes.fper = (b) => { u.filtro.per = b.getAttribute('data-v'); u.filtro.pag = 1; };
  J.acoes.pag = () => { u.filtro.pag++; document.getElementById('tabela-lanc').innerHTML = J.tabelaLanc(); return false; };
  J.acoes.limpar = () => { const per = u.filtro.chaves ? 'mes' : u.filtro.per; u.filtro = Object.assign(J.FILTRO(), { per: per === 'livre' ? 'mes' : per }); };
  /* Abre o extrato já filtrado (clique em gráfico, card ou resposta do assistente) */
  J.abrirExtrato = (f, m) => { u.filtro = Object.assign(J.FILTRO(), f); if (m) u.mes = m; u.filtroAberto = false; J.ir('lancamentos'); };
  J.acoes.ver = (b) => { const a = (k) => b.getAttribute('data-' + k) || ''; J.abrirExtrato({ tipo: a('tipo'), cat: a('cat'), conta: a('conta'), forma: a('forma'), ident: a('ident'), status: a('status'), per: a('per') || 'mes', de: a('de'), ate: a('ate'), chaves: a('chaves') ? a('chaves').split(',') : null, rotulo: a('rotulo') }, a('m')); return false; };
  J.acoes.cat = (b) => { J.abrirExtrato({ cat: b.getAttribute('data-cat'), per: u.tab === 'visao' ? u.per : u.tab === 'relatorios' ? 'ano' : 'mes' }); return false; };

  /* ---- Receitas ---- */
  J.views.receitas = () => {
    const k = J.doMes(u.mes), ant = J.doMes(J.addMeses(u.mes, -1)), tipos = [...new Set(k.rec.map((r) => r.tipo || 'Outros'))];
    const porTipo = tipos.map((t) => { const l = k.rec.filter((r) => (r.tipo || 'Outros') === t); return { t, rec: J.somaRec(l), prev: J.soma(l) }; }).sort((a, b) => b.prev - a.prev);
    return `<div class="grid g4">
        ${J.kpi('Previsto no mês', J.fmt(k.totPrev), J.plural(k.rec.length, 'receita', 'receitas'), 'calendar', '')}
        ${J.kpi('Recebido', J.fmt(k.totRec), J.delta(ant.rec.length ? J.variacao(k.totRec, ant.totRec) : null), 'down', 'pos')}
        ${J.kpi('Falta receber', J.fmt(k.aReceber), k.aReceber ? 'ainda não entrou' : 'tudo recebido', 'clock', 'gold')}
        ${J.kpi('Receitas recorrentes', J.fmt(J.soma(k.rec.filter((r) => r.fixa))), 'repetem sozinhas', 'repeat', '')}
      </div>
      <div class="grid g2 g-side">
        ${J.secao('Receitas do mês', J.linhasMov(k.rec.slice().sort(J.porData), { semDias: true, vazio: 'Nenhuma receita neste mês.' }), J.btn('Nova receita', 'novo', { cls: 'sm', ic: 'plus', attrs: 'data-tipo="receita"' }))}
        ${J.secao('De onde vem o dinheiro', porTipo.length ? porTipo.map((x) => `<div class="bar-row"><div class="mini-row"><span>${J.esc(x.t)}</span><span class="num"><b>${J.fmt(x.rec)}</b> <small class="muted">de ${J.fmt(x.prev)}</small></span></div>${J.progresso(x.prev ? x.rec / x.prev : 0)}</div>`).join('') : J.vazioBox('Nenhuma receita neste mês.', '', 'down'))}
      </div>`;
  };

  /* ---- Despesas ---- */
  J.views.despesas = () => {
    const m = u.mes, k = J.doMes(m), ant = J.doMes(J.addMeses(m, -1)), ver = (t) => `data-act="ver" data-tipo="${t}"`;
    const fixas = J.dados.fixas.filter((f) => f.kind === 'desp' && (!f.fim || f.fim >= m) && f.inicio <= J.addMeses(m, 11));
    return `<div class="grid g4">
        ${J.kpi('Recorrentes', J.fmt(k.totFix), J.plural(k.fix.length, 'compromisso', 'compromissos'), 'repeat', 'neg', ver('fixa'))}
        ${J.kpi('Variáveis', J.fmt(k.totVar), J.delta(ant.rec.length ? J.variacao(k.totVar, ant.totVar) : null, true), 'up', 'neg', ver('variavel'))}
        ${J.kpi('Parcelas do mês', J.fmt(k.totParc), J.plural(k.parc.length, 'compra parcelada', 'compras parceladas'), 'layers', '', ver('parcela'))}
        ${J.kpi('Pendente', J.fmt(k.totPend), J.plural(k.pend.length, 'conta a pagar', 'contas a pagar'), 'clock', 'gold', 'data-act="ver" data-tipo="despesa" data-status="pendente"')}
      </div>
      ${J.secao('Despesas do mês', J.linhasMov(k.desp.slice().sort(J.porData), { vazio: 'Nenhuma despesa neste mês.' }), J.btn('Nova despesa', 'novo', { cls: 'sm', ic: 'plus', attrs: 'data-tipo="despesa"' }))}
      ${J.secao('Gastos recorrentes cadastrados', fixas.length ? `<ul class="bills">${fixas.map((f) => { let p = m; while (p < f.inicio || !J.fixaAtiva(Object.assign({}, f, { fim: null }), p)) p = J.addMeses(p, 1); const ch = `f${f.id}:${p}`; return `<li><span class="mov-ic" style="--c:${J.CAT[f.cat].cor}">${J.svg('repeat', 16)}</span><div><b>${J.esc(f.desc)}</b><small>${J.CAT[f.cat].nome} · ${J.esc(f.pag || '')} · dia ${f.dia}${(f.cada || 1) > 1 ? ` · ${J.nomeCada(f.cada).toLowerCase()}` : ''} · desde ${J.nomeMes(f.inicio).toLowerCase()}</small></div><b class="num">${J.fmt(f.valor)}</b><span class="acts">${J.icBtn('edit', `Editar ${f.desc}`, 'editar', `data-ch="${ch}"`)}${J.icBtn('x', `Encerrar ${f.desc}`, 'excluir', `data-ch="${ch}"`)}</span></li>`; }).join('')}</ul>` : J.vazioBox('Nenhum gasto recorrente ativo.', J.btn('Cadastrar', 'novo', { cls: 'sm ghost', attrs: 'data-tipo="recorrente"' }), 'repeat'))}`;
  };
})(window.J);
