/* Jarvis Finance · tela de Relatórios */
'use strict';
(function (J) {
  const u = J.ui; u.rel = { tipo: 'categoria', per: 'mes', de: '', ate: '', cat: '', conta: '', pag: 1 };
  const filtros = () => {
    const r = u.rel, m = u.mes, n = { '3m': 2, '6m': 5, '12m': 11 }[r.per] || 0, fx = J.faixaDados();
    const iv = r.per === 'livre' ? { de: r.de, ate: r.ate } : r.per === 'tudo' ? { de: fx.ini + '-01', ate: J.dataNoMes(fx.fim, 31) } : { de: (r.per === 'ano' ? m.slice(0, 4) + '-01' : J.addMeses(m, -n)) + '-01', ate: J.dataNoMes(r.per === 'ano' ? m.slice(0, 4) + '-12' : m, 31) };
    if (iv.de && iv.ate && iv.de > iv.ate) [iv.de, iv.ate] = [iv.ate, iv.de]; return Object.assign(iv, { cat: r.cat, conta: r.conta });
  };
  J.views.relatorios = () => {
    const f = u.rel, r = J.relatorio(f.tipo, filtros()), t = J.textoCelula, vis = r.linhas.slice(0, f.pag * 30), val = (v, c) => (c === 'm' && v !== '' && v != null ? J.fmt(v) : t(v, c));
    const sel = (k, rot, ops) => J.campo(rot, `<select data-muda="relf" name="${k}">${J.opts(ops, f[k])}</select>`), sem = f.tipo === 'metas';
    const topo = `<div class="rel-t" role="group" aria-label="Tipo de relatório">${J.RELATORIOS.map((x) => `<button type="button" class="${x[0] === f.tipo ? 'on' : ''}" data-act="reltipo" data-v="${x[0]}" aria-pressed="${x[0] === f.tipo}">${J.svg(x[2], 18)}<span>${x[1]}</span></button>`).join('')}</div>
      <section class="card rel-f"><div class="per-l">${J.seg('Período', [['mes', 'Mês']].concat(J.PERIODOS.slice(1), [['tudo', 'Tudo'], ['livre', 'Datas']]), f.per, 'relper', 'rola')}${['livre', 'tudo'].indexOf(f.per) < 0 ? J.seletorMes() : ''}</div>
        <div class="form">${f.per === 'livre' ? J.campo('De', `<input type="date" data-muda="relf" name="de" value="${f.de}">`) + J.campo('Até', `<input type="date" data-muda="relf" name="ate" value="${f.ate}">`) : ''}${sem ? '' : sel('cat', 'Categoria', [['', 'Todas']].concat(J.CATS.map((c) => [c.id, c.nome]))) + sel('conta', 'Conta ou cartão', [['', 'Todas']].concat(J.nomesContas().map((c) => [c, c])))}</div></section>`;
    const linha = (l, i) => { const a = r.vers ? r.vers[i] : r.chaves && r.chaves[i] ? `data-act="detalhe" data-ch="${r.chaves[i]}"` : ''; return `<tr>${l.map((v, c) => `<td data-l="${r.cols[c][0]}" class="${r.cols[c][1] === 't' || r.cols[c][1] === 'd' ? '' : 'r num'}">${c === (r.cols[0][1] === 'd' ? 1 : 0) && a ? `<button type="button" class="link" ${a}>${J.esc(val(v, r.cols[c][1]))}</button>` : J.esc(val(v, r.cols[c][1]))}</td>`).join('')}</tr>`; };
    const exp = `<span class="acts">${[['pdf', 'PDF'], ['xlsx', 'Excel'], ['csv', 'CSV']].map((x) => `<button type="button" class="btn sm ghost" data-act="relexp" data-f="${x[0]}">${J.svg('download', 15)} ${x[1]}</button>`).join('')}</span>`;
    return `${topo}<div class="grid g4">${r.kpis.map((k) => `<div class="card kpi"><span class="lbl">${k[0]}</span><div class="kpi-v num">${typeof k[1] === 'number' ? J.fmt(k[1]) : J.esc(k[1])}</div></div>`).join('')}</div>
      ${r.linhas.length ? `${r.grafico ? J.secao(r.titulo.replace('Relatório: ', '').replace(/^./, (c) => c.toUpperCase()), r.grafico, `<span class="muted sm">${r.periodo}</span>`) : ''}${J.secao('Detalhes', `<div class="tbl"><table class="t-rel"><thead><tr>${r.cols.map((c) => `<th${c[1] === 't' || c[1] === 'd' ? '' : ' class="r"'}>${c[0]}</th>`).join('')}</tr></thead><tbody>${vis.map(linha).join('')}</tbody></table></div>${r.linhas.length > vis.length ? `<div class="pager">${J.btn(`Mostrar mais (${r.linhas.length - vis.length})`, 'relpag', { cls: 'sm ghost' })}</div>` : ''}${r.nota ? `<p class="muted sm">${J.esc(r.nota)}</p>` : ''}`, exp)}` : J.secao('Sem dados', J.vazioBox('Nenhum lançamento combina com este período e filtro.', '', 'chart'))}
      ${J.secao('Relatórios prontos', `<p class="muted sm">O PDF do mês traz resumo, categorias, comparação, metas e todos os lançamentos. A planilha do ano traz os 12 meses.</p><div class="w-steps">${J.btn(`PDF de ${J.nomeMes(u.mes).toLowerCase()}`, 'pdf', { cls: 'ghost', ic: 'file' })}${J.btn(`Planilha de ${u.mes.slice(0, 4)}`, 'xlsx', { cls: 'ghost', ic: 'chart' })}${J.btn(`CSV de ${u.mes.slice(0, 4)}`, 'csv', { cls: 'ghost', ic: 'list' })}</div>`)}`;
  };
  J.escolheu.relf = (el) => { u.rel[el.name] = el.value; u.rel.pag = 1; J.render(); };
  Object.assign(J.acoes, {
    reltipo: (b) => { u.rel.tipo = b.getAttribute('data-v'); u.rel.pag = 1; }, relpag: () => { u.rel.pag++; },
    relper: (b) => { const v = b.getAttribute('data-v'); if (v === 'livre' && !u.rel.de) { u.rel.de = u.mes + '-01'; u.rel.ate = J.dataNoMes(u.mes, 31); } u.rel.per = v; u.rel.pag = 1; },
    relabrir: (b) => { Object.assign(u.rel, { tipo: b.getAttribute('data-t'), per: 'livre', de: b.getAttribute('data-de'), ate: b.getAttribute('data-ate'), cat: '', conta: '', pag: 1 }); J.ir('relatorios'); return false; },
    relexp: (b) => { const t = b.getAttribute('data-t'); return J.exportarRelatorio(t ? J.relatorio(t, { de: b.getAttribute('data-de'), ate: b.getAttribute('data-ate') }) : J.relatorio(u.rel.tipo, filtros()), b.getAttribute('data-f')); },
    pdf: () => { J.baixarPDF(); return false; }, xlsx: () => { J.baixarXLSX(); return false; },
    csv: () => { const a = u.mes.slice(0, 4), l = J.movimentos(a + '-01-01', a + '-12-31').sort(J.porData).reverse(); J.baixar(`jarvis-${a}.csv`, J.montarCSV([['Data', 'd'], ['Tipo', 't'], ['Descrição', 't'], ['Categoria', 't'], ['Identificação', 't'], ['Conta', 't'], ['Forma', 't'], ['Valor', 'm'], ['Situação', 't']], l.map((t) => { const r = J.ehRec(t), tr = t.origem === 'transf'; return [t.data, tr ? 'Transferência' : r ? 'Receita' : t.parcela ? `Parcela ${t.i}/${t.n}` : 'Despesa', t.desc, tr ? '' : r ? t.tipo || '' : J.CAT[t.cat].nome, t.ident || '', t.pag || '', t.forma || '', r || tr ? t.valor : -t.valor, tr ? 'Feita' : r ? (t.recebido >= t.valor ? 'Recebido' : 'A receber') : t.pago ? 'Pago' : 'Pendente']; })), 'text/csv;charset=utf-8').then((ok) => { if (ok) J.toast('CSV pronto.'); }); return false; }
  });
})(window.J);
