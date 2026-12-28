/* Jarvis Finance · operações sobre os lançamentos: validar, gravar, editar, excluir. Formulário, voz e assistente passam por aqui. */
'use strict';
(function (J) {
  const DATA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, MES = /^\d{4}-(0[1-9]|1[0-2])$/, MAX = 99999999.99;
  const LISTA = { despesa: 'despesas', receita: 'receitas', transferencia: 'transferencias', parcelado: 'parcelas', recorrente: 'fixas' };
  J.LISTA_DE = LISTA;
  J.CADA = [[1, 'Todo mês'], [2, 'A cada 2 meses'], [3, 'A cada 3 meses'], [6, 'A cada 6 meses'], [12, 'Uma vez por ano']];
  J.nomeCada = (n) => { const x = J.CADA.find((c) => c[0] === n); return x ? x[1] : `A cada ${n} meses`; };
  const dataReal = (d) => DATA.test(d) && +d.slice(8, 10) <= J.diasNoMes(d.slice(0, 7));

  /* Devolve { erros: { campo: mensagem }, v: valores limpos } */
  J.validar = (tipo, x) => {
    const e = {}, v = { desc: String(x.desc || '').trim().slice(0, 160), valor: typeof x.valor === 'number' ? J.r2(x.valor) : J.parse(x.valor), ident: String(x.ident || '').trim().slice(0, 80), obs: String(x.obs || '').trim().slice(0, 500) };
    if (!(v.valor > 0)) e.valor = 'Informe um valor maior que zero.'; else if (v.valor > MAX) e.valor = 'Valor alto demais.';
    if (tipo === 'transferencia') {
      Object.assign(v, { data: x.data, de: String(x.de || ''), para: String(x.para || ''), desc: v.desc || 'Transferência' });
      if (!dataReal(v.data)) e.data = 'Informe uma data válida.'; if (!v.de) e.de = 'Escolha de onde sai.'; if (!v.para) e.para = 'Escolha para onde vai.'; else if (v.de === v.para) e.para = 'Escolha uma conta diferente da de origem.';
      return { erros: e, v };
    }
    if (!v.desc) e.desc = 'Dê um nome ao lançamento.';
    v.pag = String(x.pag || '').trim() || J.contaPadrao(); v.forma = J.ehCartao(v.pag) ? 'Cartão de crédito' : J.FORMAS.indexOf(x.forma) >= 0 ? x.forma : '';
    if (tipo !== 'receita') v.cat = J.temCat(x.cat) ? x.cat : 'outros';
    if (tipo === 'despesa' || tipo === 'receita') { v.data = x.data; if (!dataReal(v.data)) e.data = 'Informe uma data válida.'; }
    if (tipo === 'despesa') v.pago = J.ehCartao(v.pag) ? !!x.pago && !J.cartaoDe(v.pag) : !!x.pago;
    if (tipo === 'receita') { v.tipo = String(x.tipo || 'Outros').slice(0, 40); v.recebido = x.recebido === '' || x.recebido == null ? v.valor : typeof x.recebido === 'number' ? J.r2(x.recebido) : J.parse(x.recebido); if (v.recebido < 0) e.recebido = 'Não pode ser negativo.'; }
    if (tipo === 'parcelado') {
      v.n = parseInt(x.n, 10); if (!(v.n >= 2 && v.n <= 120)) e.n = 'De 2 a 120 parcelas.';
      v.data = dataReal(x.data) ? x.data : J.HOJE; const c = J.cartaoDe(v.pag);
      v.inicio = MES.test(x.inicio) ? x.inicio : c ? J.mesFatura(c, v.data) : J.addMeses(v.data.slice(0, 7), 1); v.dia = c ? c.vencimento : Math.min(31, Math.max(1, parseInt(x.dia, 10) || +v.data.slice(8, 10)));
    }
    if (tipo === 'recorrente') {
      v.kind = x.kind === 'rec' ? 'rec' : 'desp'; v.dia = parseInt(x.dia, 10); if (!(v.dia >= 1 && v.dia <= 31)) e.dia = 'De 1 a 31.';
      v.inicio = MES.test(x.inicio) ? x.inicio : J.MES_ATUAL; v.fim = MES.test(x.fim) ? x.fim : null; if (v.fim && v.fim < v.inicio) e.fim = 'O fim vem antes do começo.';
      v.cada = [1, 2, 3, 6, 12].indexOf(+x.cada) >= 0 ? +x.cada : 1; if (v.kind === 'rec') { v.tipo = String(x.tipo || 'Outros').slice(0, 40); delete v.cat; }
    }
    return { erros: e, v };
  };

  /* Já existe um lançamento igual (mesmo valor, data e nome)? */
  J.igualA = (tipo, v, id) => {
    if (tipo === 'recorrente') return J.dados.fixas.find((f) => f.id !== id && f.kind === v.kind && f.valor === v.valor && (!f.fim || f.fim >= v.inicio) && J.semAcento(f.desc) === J.semAcento(v.desc)) || null;
    if (tipo === 'parcelado') return J.dados.parcelas.find((p) => p.id !== id && p.total === v.valor && p.n === v.n && J.semAcento(p.desc) === J.semAcento(v.desc) && p.inicio === v.inicio) || null;
    return J.dados[LISTA[tipo]].find((d) => d.id !== id && d.valor === v.valor && d.data === v.data && J.semAcento(d.desc) === J.semAcento(v.desc) && (tipo !== 'transferencia' || (d.de === v.de && d.para === v.para))) || null;
  };

  const limpo = (o) => { Object.keys(o).forEach((k) => { if (o[k] === '' || o[k] === undefined) delete o[k]; }); return o; };
  /* Grava (cria ou edita). op: { id, escopo: 'todos' | 'frente' | 'mes', m, pagoPrimeiro, anx } */
  J.gravar = (tipo, v, op) => {
    op = op || {}; const D = J.dados, lista = D[LISTA[tipo]], velho = op.id ? J.porId(lista, op.id) : null, antes = velho ? JSON.parse(JSON.stringify(velho)) : null;
    let campos, mes, msg, orc = '', item = velho;
    if (tipo === 'despesa') { campos = { desc: v.desc, cat: v.cat, valor: v.valor, data: v.data, pag: v.pag, pago: v.pago }; mes = v.data.slice(0, 7); }
    else if (tipo === 'receita') { campos = { desc: v.desc, tipo: v.tipo, valor: v.valor, recebido: v.recebido, data: v.data, pag: v.pag }; mes = v.data.slice(0, 7); }
    else if (tipo === 'transferencia') { campos = { desc: v.desc, valor: v.valor, data: v.data, de: v.de, para: v.para }; mes = v.data.slice(0, 7); }
    else if (tipo === 'parcelado') { campos = { desc: v.desc, total: v.valor, n: v.n, inicio: v.inicio, pag: v.pag, cat: v.cat, data: v.data, dia: v.dia }; mes = v.inicio; }
    else { campos = { kind: v.kind, desc: v.desc, valor: v.valor, dia: v.dia, inicio: v.inicio, fim: v.fim, cada: v.cada, pag: v.pag }; if (v.kind === 'rec') campos.tipo = v.tipo; else campos.cat = v.cat; mes = v.inicio; }
    ['ident', 'obs', 'forma'].forEach((k) => { campos[k] = v[k] || ''; });
    if (op.anx != null) campos.anx = op.anx;

    const aplicar = () => {
      if (!velho) { item = limpo(Object.assign({ id: J.novoId() }, campos)); if (tipo === 'recorrente') { item.fim = v.fim; if (op.pagoPrimeiro) { if (v.kind === 'rec') (D.recebidos[mes] = D.recebidos[mes] || {})[item.id] = v.valor; else (D.pagos[mes] = D.pagos[mes] || []).push(item.id); } } lista.push(item); return; }
      if (tipo === 'recorrente') {
        const m = op.m || J.MES_ATUAL;
        if (op.escopo === 'mes') { (velho.valores = velho.valores || {})[m] = v.valor; mes = m; return; }
        if (op.escopo === 'frente' && velho.inicio < m) {
          /* o passado fica como estava: encerra o antigo no mês anterior e cria a continuação */
          let ini = m; while (!J.fixaAtiva(Object.assign({}, velho, { fim: null }), ini)) ini = J.addMeses(ini, 1);
          const fim = velho.fim; velho.fim = J.addMeses(m, -1);
          item = limpo(Object.assign({ id: J.novoId() }, campos, { inicio: ini })); item.fim = v.fim !== undefined ? v.fim : fim; lista.push(item);
          Object.keys(D.pagos).forEach((x) => { if (x >= m) { const p = D.pagos[x].indexOf(velho.id); if (p >= 0) D.pagos[x][p] = item.id; } });
          Object.keys(D.recebidos).forEach((x) => { if (x >= m && D.recebidos[x][velho.id] != null) { D.recebidos[x][item.id] = D.recebidos[x][velho.id]; delete D.recebidos[x][velho.id]; } });
          if (velho.valores) Object.keys(velho.valores).forEach((x) => { if (x >= m) delete velho.valores[x]; });
          mes = ini; return;
        }
        delete velho.valores; mes = op.m || mes;
      }
      Object.assign(velho, campos); limpo(velho); if (tipo === 'recorrente') velho.fim = v.fim;
    };
    if (v.cat) orc = J.comAvisoOrc(v.cat, mes, aplicar); else { aplicar(); J.limparCache(); }
    J.registrar(velho ? 'editou' : 'criou', LISTA[tipo], item, velho ? antes : null);
    if (velho) msg = op.escopo === 'mes' ? `Valor de ${J.mesNome(mes).toLowerCase()} alterado.` : op.escopo === 'frente' && item !== velho ? `Alterado a partir de ${J.nomeMes(mes).toLowerCase()}. Os meses anteriores ficaram como estavam.` : 'Alterações salvas.';
    else msg = tipo === 'despesa' ? (J.cartaoDe(v.pag) ? `Despesa lançada na fatura de ${J.mesNome(J.mesFatura(J.cartaoDe(v.pag), v.data)).toLowerCase()} do ${v.pag}.` : 'Despesa lançada.') : tipo === 'receita' ? 'Receita lançada.' : tipo === 'transferencia' ? 'Transferência registrada.'
      : tipo === 'parcelado' ? `Compra lançada: ${v.n}x de ${J.fmt(J.valorParcela(item, v.n))}, de ${J.nomeMes(v.inicio).toLowerCase()} a ${J.nomeMes(J.addMeses(v.inicio, v.n - 1)).toLowerCase()}.` : `${v.kind === 'rec' ? 'Receita' : 'Conta'} recorrente criada a partir de ${J.nomeMes(v.inicio).toLowerCase()}.`;
    return { item, m: mes, msg: msg + orc };
  };

  /* "f12:2026-12", "p7:2026-12", "d3", "r4", "t9" → lançamento original */
  J.itemDe = (chave) => {
    const r = /^([rdfpt])(\d+)(?::(\d{4}-\d{2}))?$/.exec(chave || ''); if (!r) return null;
    const lista = { r: 'receitas', d: 'despesas', f: 'fixas', p: 'parcelas', t: 'transferencias' }[r[1]], item = J.porId(J.dados[lista], +r[2]); if (!item) return null;
    const m = r[3] || (item.data || J.MES_ATUAL).slice(0, 7), k = J.doMes(m);
    const mov = r[1] === 't' ? Object.assign({}, item, { origem: 'transf' }) : k.rec.concat(k.desp).find((t) => J.chaveMov(t) === chave) || null;
    return { chave, lista, item, m, mov, tipo: { r: 'receita', d: 'despesa', f: 'recorrente', p: 'parcelado', t: 'transferencia' }[r[1]] };
  };
  /* Exclui de vez. Fica no histórico e pode ser restaurado. */
  J.excluir = (lista, id) => {
    const l = J.dados[lista], x = J.porId(l || [], id); if (!x) return null;
    J.dados[lista] = l.filter((y) => y.id !== id); J.registrar('excluiu', lista, x, x); J.limparCache(); return x;
  };
  J.encerrarFixa = (id, m) => {
    const f = J.porId(J.dados.fixas, id); if (!f) return null;
    if (f.inicio >= m) return J.excluir('fixas', id); const antes = JSON.parse(JSON.stringify(f)); f.fim = J.addMeses(m, -1); J.registrar('encerrou', 'fixas', f, antes); J.limparCache(); return f;
  };
  J.cancelarParcelas = (id, m) => {
    const p = J.porId(J.dados.parcelas, id); if (!p) return null; const antes = JSON.parse(JSON.stringify(p));
    p.canceladaEm = m < p.inicio ? p.inicio : m; J.registrar('cancelou', 'parcelas', p, antes); J.limparCache(); return p;
  };
  /* Mudar o nome da conta ou do cartão acompanha tudo o que já foi lançado nele */
  J.renomearConta = (de, para) => {
    const D = J.dados; if (de === para) return;
    [D.receitas, D.despesas, D.fixas, D.parcelas].forEach((l) => l.forEach((x) => { if (x.pag === de) x.pag = para; }));
    D.transferencias.forEach((t) => { if (t.de === de) t.de = para; if (t.para === de) t.para = para; });
    Object.keys(D.faturas).forEach((k) => { if (D.faturas[k].conta === de) D.faturas[k].conta = para; });
    if (D.config.contaPadrao === de) D.config.contaPadrao = para; J.limparCache();
  };
  /* Marca pago / pendente a partir da chave */
  J.alternarPago = (chave) => { const o = J.itemDe(chave); if (!o || !o.mov || J.ehRec(o.mov) || o.tipo === 'transferencia') return false; J.marcarItem(o.mov, !o.mov.pago); J.limparCache(); return true; };
})(window.J);
