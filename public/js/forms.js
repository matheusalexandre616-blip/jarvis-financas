/* Jarvis Finance · painel "Adicionar", formulário único de lançamentos, detalhe e pagamento de fatura */
'use strict';
(function (J) {
  const u = J.ui;
  const TIPOS = [['despesa', 'Despesa'], ['receita', 'Receita'], ['transferencia', 'Transferência'], ['parcelado', 'Parcelada'], ['recorrente', 'Recorrente']];
  const NOVO = { despesa: 'Nova despesa', receita: 'Nova receita', transferencia: 'Transferência', parcelado: 'Compra parcelada', recorrente: 'Conta recorrente' };

  /* ---- "+" central: frase escrita ou falada, ou um dos cinco formulários ---- */
  J.modais.mais = () => {
    const tipos = [['receita', 'Nova receita', 'down', 'pos'], ['despesa', 'Nova despesa', 'up', 'neg'], ['transferencia', 'Transferência', 'swap', ''], ['parcelado', 'Compra parcelada', 'layers', 'gold'], ['recorrente', 'Conta recorrente', 'repeat', '']];
    const corpo = u.pendente ? J.cartaoPendente() : `<div class="rap-g">${tipos.map((t) => `<button type="button" data-act="novo" data-tipo="${t[0]}"><span class="kpi-ic ${t[3]}">${J.svg(t[2], 20)}</span>${t[1]}</button>`).join('')}</div>
      <span class="lbl">Ou conte do seu jeito</span>
      <form class="ask" data-form="rapido" autocomplete="off"><input name="q" placeholder="${u.ouvindo ? 'Ouvindo… pode falar' : 'Ex.: gastei 85 no supermercado pelo Pix'}" aria-label="Escreva o lançamento"><button type="button" class="mic${u.ouvindo ? ' on' : ''}" data-act="voz" aria-pressed="${!!u.ouvindo}" aria-label="${u.ouvindo ? 'Parar de ouvir' : 'Falar o lançamento'}">${J.svg('mic', 20, 2)}</button><button type="submit" aria-label="Enviar">${J.svg('send', 18, 2.2)}</button></form>
      ${u.ouvindo ? '<p class="voz-status" role="status" aria-live="polite">Ligando o microfone…</p>' : `<p class="muted sm">${u.vozErro ? `<b class="voz-erro">${J.esc(u.vozErro)}</b>` : J.vozDitado ? 'Toque no microfone daqui e depois no microfone do teclado para ditar. Você confere antes de salvar.' : 'Você confere tudo antes de salvar.'}</p>`}`;
    return J.janela('Adicionar', corpo, 'rapido');
  };

  /* ---- formulário único ---- */
  const valoresDe = (md) => {
    if (md.v) return md.v;
    const hoje = md.data || J.dataPadrao(u.mes), base = { data: hoje, pag: J.contaPadrao(), forma: '', pago: true, cat: '', tipo: 'Salário', inicio: '', dia: +hoje.slice(8, 10), cada: 1, kind: 'desp', n: 2 };
    if (!md.ch) return base;
    const o = J.itemDe(md.ch); if (!o) return null;
    const x = o.item, v = Object.assign(base, JSON.parse(JSON.stringify(x)));
    v.valor = o.tipo === 'parcelado' ? x.total : o.tipo === 'recorrente' && o.mov ? o.mov.valor : x.valor;
    if (o.tipo === 'receita' && x.recebido == null) v.recebido = x.valor;
    if (o.tipo === 'parcelado') { v.data = x.data || x.inicio + '-01'; v.dia = x.dia || 10; }
    if (md.dup) { if (o.tipo === 'despesa' || o.tipo === 'receita' || o.tipo === 'transferencia') v.data = hoje; delete v.id; v.anx = 0; if (o.tipo === 'recorrente') { v.inicio = u.mes; v.fim = null; } if (o.tipo === 'parcelado') { v.inicio = ''; v.data = hoje; } }
    /* valores sugeridos pelo assistente: a pessoa revisa e salva */
    if (md.novo) Object.assign(v, md.novo);
    return v;
  };
  J.modais.lanc = (md) => {
    const o = md.ch ? J.itemDe(md.ch) : null; if (md.ch && !o) return '';
    const t = o ? o.tipo : md.tipo || 'despesa', editando = !!o && !md.dup, v = valoresDe(md); md.v = v;
    const req = 'required maxlength="160" autocomplete="off"';
    const seg = o ? '' : `<div class="seg seg-r" role="group" aria-label="Tipo de lançamento">${TIPOS.map((s) => `<button type="button" class="${t === s[0] ? 'on' : ''}" data-act="mtipo" data-tipo="${s[0]}" aria-pressed="${t === s[0]}">${s[1]}</button>`).join('')}</div>`;
    const desc = (ph, rot) => J.campo(rot || 'Descrição', J.inp('desc', `${req} data-input="lancnome" placeholder="${ph}" value="${J.esc(v.desc || '')}"`), 'full');
    const valor = (rot) => J.campo(rot || 'Valor (R$)', J.money('valor', v.valor, true));
    const data = (rot) => J.campo(rot || 'Data', `<input name="data" type="date" required value="${v.data || ''}">`);
    const cat = J.campo('Categoria', J.selCat('cat', v.cat || 'outros', 'data-muda="lanccat"')), conta = (rot) => J.campo(rot || 'Conta ou cartão', J.selConta('pag', v.pag, 'data-muda="conta"'));
    const noCartao = J.ehCartao(v.pag), forma = noCartao ? '' : J.campo('Forma de pagamento', `<select name="forma">${J.opts([['', 'Não informar']].concat(J.FORMAS.filter((f) => f !== 'Cartão de crédito').map((f) => [f, f])), v.forma)}</select>`);
    const ident = (rot, ph) => J.campo(rot, J.inp('ident', `maxlength="80" data-input="lancnome" autocomplete="off" list="idents" placeholder="${ph}" value="${J.esc(v.ident || '')}"`));
    const extra = J.campo('Observações', `<textarea name="obs" maxlength="500" rows="2" placeholder="Opcional">${J.esc(v.obs || '')}</textarea>`, 'full') + (J.anexos.suportado() ? `<div class="fld full"><span>Anexos</span><div id="anx" class="anx" data-dono="${editando ? `${o.lista}:${o.item.id}` : ''}"></div><label class="btn ghost sm anx-b">${J.svg('clip', 16)} Juntar foto ou PDF<input type="file" name="anexo" accept="image/*,application/pdf" multiple hidden></label><small>Até 10 MB cada. Ficam só neste aparelho.</small></div>` : '');
    let c = '';
    if (t === 'despesa') c = valor() + data('Data ou vencimento') + desc('Ex.: Compras da semana') + cat + ident('Identificação', 'Loja ou pessoa') + conta() + forma + (J.cartaoDe(v.pag) ? `<p class="muted sm full">${J.svg('card', 14)} Entra na fatura do ${J.esc(v.pag)} pelo dia de fechamento.</p>` : J.tgl('pago', 'Já está pago', v.pago)) + extra;
    else if (t === 'receita') c = valor('Valor previsto (R$)') + J.campo('Valor recebido (R$)', J.money('recebido', v.recebido) + '<small>Em branco = recebido por inteiro. Zero = ainda não entrou.</small>') + desc('Ex.: Salário, freelance') + J.campo('Tipo', `<select name="tipo">${J.opts(J.TIPOS_REC.indexOf(v.tipo) >= 0 ? J.TIPOS_REC : J.TIPOS_REC.concat(v.tipo), v.tipo)}</select>`) + data() + J.campo('Conta', J.selConta('pag', v.pag)) + ident('Identificação', 'Quem pagou') + extra;
    else if (t === 'transferencia') { const ns = J.nomesContas(v.de).filter((n) => !J.ehCartao(n)); c = valor() + data() + J.campo('De', `<select name="de">${J.opts([['', 'Escolha']].concat(ns.map((n) => [n, n])), v.de)}</select>`) + J.campo('Para', `<select name="para">${J.opts([['', 'Escolha']].concat(ns.map((n) => [n, n])), v.para)}</select>`) + J.campo('Descrição', J.inp('desc', `maxlength="160" autocomplete="off" placeholder="Transferência" value="${J.esc(v.desc || '')}"`), 'full') + '<p class="muted sm full">Transferência entre as suas contas: não conta como receita nem despesa. O Jarvis só registra, não movimenta dinheiro.</p>' + extra; }
    else if (t === 'parcelado') {
      const crt = J.cartaoDe(v.pag);
      c = valor('Valor total (R$)') + J.campo('Número de parcelas', `<input name="n" type="number" inputmode="numeric" min="2" max="120" required value="${v.n || 2}">`) + desc('Ex.: Geladeira', 'Compra') + conta('Cartão ou conta') + data('Data da compra') + cat + ident('Identificação', 'Loja') +
        J.campo('Primeira parcela em', `<input name="inicio" type="month" value="${v.inicio || ''}"><small>${crt ? 'Em branco, segue o fechamento do cartão.' : 'Em branco, começa no mês seguinte.'}</small>`) + (crt ? '' : J.campo('Dia do vencimento', `<input name="dia" type="number" inputmode="numeric" min="1" max="31" value="${v.dia || 10}">`)) + '<p class="muted sm full" id="previa-parc"></p>' + extra;
    } else {
      const rec = v.kind === 'rec';
      c = (editando ? '' : `<div class="full">${J.seg('Entrada ou saída', [['desp', 'Conta a pagar'], ['rec', 'Receita']], v.kind, 'mkind')}</div>`) + `<input type="hidden" name="kind" value="${v.kind}">` + valor() + J.campo('Dia do mês', `<input name="dia" type="number" inputmode="numeric" min="1" max="31" required value="${v.dia || 1}">`) + desc(rec ? 'Ex.: Salário' : 'Ex.: Aluguel, internet') +
        (rec ? J.campo('Tipo', `<select name="tipo">${J.opts(J.TIPOS_REC, v.tipo)}</select>`) : cat) + J.campo('Repete', `<select name="cada">${J.opts(J.CADA, v.cada)}</select>`) + conta(rec ? 'Conta' : '') + (rec ? '' : forma) + ident('Identificação', rec ? 'Quem paga' : 'Empresa') +
        J.campo('Começa em', `<input name="inicio" type="month" required value="${v.inicio || u.mes}">`) + J.campo('Termina em', `<input name="fim" type="month" value="${v.fim || ''}"><small>Em branco = sem data para acabar.</small>`) +
        (editando ? `<fieldset class="full escopo"><legend>Aplicar a mudança</legend>${[['frente', `De ${J.nomeMes(o.m).toLowerCase()} em diante`], ['mes', `Só o valor de ${J.nomeMes(o.m).toLowerCase()}`], ['todos', 'Em todos os meses, inclusive os passados']].map((e) => `<label class="tgl"><input type="radio" name="escopo" value="${e[0]}" ${e[0] === (md.escopo || 'frente') ? 'checked' : ''}><span>${e[1]}</span></label>`).join('')}</fieldset>` : J.tgl('pagoPrimeiro', rec ? 'A primeira já entrou' : 'A primeira já está paga', false)) + extra;
    }
    const idents = [...new Set(J.dados.despesas.concat(J.dados.receitas, J.dados.fixas, J.dados.parcelas).map((x) => x.ident).filter(Boolean))].slice(0, 80);
    return J.janela(editando ? `Editar ${{ despesa: 'despesa', receita: 'receita', transferencia: 'transferência', parcelado: 'compra parcelada', recorrente: v.kind === 'rec' ? 'receita recorrente' : 'conta recorrente' }[t]}` : md.dup ? 'Duplicar lançamento' : NOVO[t],
      `${seg}<form class="form" data-form="lanc" data-tipo="${t}" autocomplete="off" novalidate>${c}<datalist id="idents">${idents.map((i) => `<option value="${J.esc(i)}">`).join('')}</datalist><div class="m-act fixo"><button type="button" class="btn ghost" data-act="fechar">Cancelar</button><button class="btn" type="submit">${editando ? 'Salvar alterações' : 'Salvar'}</button></div></form>`, 'lanc');
  };
  /* guarda o que já foi digitado ao trocar o tipo ou a conta */
  J.lerForm = (f) => { const fd = new FormData(f), o = {}; fd.forEach((x, k) => { if (typeof x === 'string') o[k] = x; }); f.querySelectorAll('input[type=checkbox]').forEach((c) => { o[c.name] = c.checked; }); return o; };
  J.guardarForm = () => {
    const f = document.querySelector('form[data-form="lanc"]'), md = u.modal; if (!f || !md || md.nome !== 'lanc') return;
    const o = J.lerForm(f); if (o.valor === '') delete o.valor; else if (o.valor != null) o.valor = J.parse(o.valor);
    if (o.recebido === '') delete o.recebido; else if (o.recebido != null) o.recebido = J.parse(o.recebido);
    if (o.escopo) md.escopo = o.escopo; md.v = Object.assign({}, md.v, o);
  };
  /* a categoria acompanha o nome digitado até a pessoa escolher uma */
  J.digitou.lancnome = (el) => {
    const md = u.modal, f = el.form, s = f && f.elements.cat; if (!s || !md || md.ch || md.catEscolhida) return;
    const c = J.adivinhaCat(`${f.elements.desc.value} ${f.elements.ident ? f.elements.ident.value : ''}`); if ([...s.options].some((o) => o.value === c)) s.value = c;
  };
  J.escolheu.lanccat = () => { u.modal.catEscolhida = true; };
  J.acoes.mtipo = (b) => { J.guardarForm(); u.modal.tipo = b.getAttribute('data-tipo'); };
  J.acoes.mkind = (b) => { J.guardarForm(); u.modal.v.kind = b.getAttribute('data-v'); };
  J.acoes.mais = () => { J.fecharModal(); u.modal = { nome: 'mais' }; u.pendente = null; u.vozErro = ''; u.sheet = false; };
  J.acoes.novo = (b) => { J.fecharModal(); u.modal = { nome: 'lanc', tipo: b.getAttribute('data-tipo') || 'despesa' }; u.sheet = false; };
  J.acoes.editar = (b) => { u.modal = { nome: 'lanc', ch: b.getAttribute('data-ch') }; };
  J.acoes.duplicar = (b) => { u.modal = { nome: 'lanc', ch: b.getAttribute('data-ch'), dup: true }; };

  J.erroForm = (f, erros) => {
    f.querySelectorAll('.erro-c').forEach((e) => e.remove()); f.querySelectorAll('[aria-invalid]').forEach((e) => e.removeAttribute('aria-invalid'));
    const ks = Object.keys(erros); ks.forEach((k) => { const el = f.elements[k]; if (!el || !el.parentNode) return; el.setAttribute('aria-invalid', 'true'); const s = document.createElement('small'); s.className = 'erro-c'; s.textContent = erros[k]; el.parentNode.appendChild(s); });
    if (ks.length) { const el = f.elements[ks[0]]; if (el && el.focus) el.focus(); else J.toast(erros[ks[0]]); }
    return ks.length > 0;
  };
  J.previaParcelas = () => {
    const f = document.querySelector('form[data-form="lanc"][data-tipo="parcelado"]'), el = document.getElementById('previa-parc'); if (!f || !el) return;
    const r = J.validar('parcelado', J.lerForm(f)); if (r.erros.valor || r.erros.n) { el.textContent = ''; return; }
    const p = { total: r.v.valor, n: r.v.n }, a = J.valorParcela(p, 1), b = J.valorParcela(p, p.n);
    el.textContent = `${p.n}x de ${J.fmtReal(b)}${a !== b ? ` (as primeiras, ${J.fmtReal(a)})` : ''}, de ${J.nomeMes(r.v.inicio).toLowerCase()} a ${J.nomeMes(J.addMeses(r.v.inicio, p.n - 1)).toLowerCase()}.`;
  };

  J.envios.lanc = async (g, fd, f) => {
    const md = u.modal, tipo = f.getAttribute('data-tipo'), o = md.ch ? J.itemDe(md.ch) : null, editando = o && !md.dup;
    const x = J.lerForm(f); if (tipo === 'receita' && x.recebido === '') x.recebido = null;
    const r = J.validar(tipo, x); if (J.erroForm(f, r.erros)) return false;
    const arqs = (fd.getAll('anexo') || []).filter((a) => a && a.size), ruim = arqs.map(J.anexos.conferir).find(Boolean); if (ruim) { J.toast(ruim); return false; }
    if (!editando && J.igualA(tipo, r.v) && !await J.confirmar('Já existe um lançamento igual', `"${r.v.desc}" de ${J.fmtReal(r.v.valor)} já está lançado. Quer lançar de novo?`, 'Lançar mesmo assim')) return false;
    if (u.modal !== md) return false;
    const snap = J.foto(), res = J.gravar(tipo, r.v, { id: editando ? o.item.id : 0, escopo: x.escopo || 'todos', m: o ? o.m : 0, pagoPrimeiro: x.pagoPrimeiro, anx: arqs.length ? ((editando && o.item.anx) || 0) + arqs.length : null });
    let msg = res.msg;
    if (res.m && res.m !== u.mes && !editando && tipo !== 'parcelado' && tipo !== 'recorrente') { u.mes = res.m; msg += ` Mostrando ${J.nomeMes(res.m).toLowerCase()}.`; }
    u.modal = null; J.mudou(msg, snap);
    if (arqs.length) J.anexos.guardar(`${J.LISTA_DE[tipo]}:${res.item.id}`, arqs).catch(() => J.toast('O lançamento foi salvo, mas o anexo não coube neste aparelho.'));
    return false;
  };

  /* ---- detalhe do lançamento ---- */
  J.modais.detalhe = (md) => {
    const o = J.itemDe(md.ch); if (!o || !o.mov) return J.janela('Lançamento', '<p class="muted">Este lançamento não existe mais.</p>');
    const t = o.mov, rec = J.ehRec(t), tr = o.tipo === 'transferencia', c = J.CAT[t.cat], l = (a, b) => (b ? `<dt>${a}</dt><dd>${b}</dd>` : '');
    const cart = !rec && !tr ? J.cartaoDe(t.pag) : null;
    const tipo = tr ? 'Transferência' : rec ? (t.fixa ? 'Receita recorrente' : 'Receita') : t.fixa ? 'Gasto recorrente' : t.parcela ? `Parcela ${t.i} de ${t.n}` : 'Despesa variável';
    const det = `<div class="det-v num ${tr ? '' : rec ? 'v-in' : 'v-out'}">${tr ? '' : rec ? '+ ' : '− '}${J.fmt(rec ? t.recebido || t.valor : t.valor)}</div>
      <dl class="conf-l">${l('Tipo', tipo)}${l('Data', J.dataLonga(t.data))}${tr ? l('De', J.esc(t.de)) + l('Para', J.esc(t.para)) : l('Categoria', rec ? J.esc(t.tipo || '') : `<i class="dot" style="background:${c.cor}"></i> ${c.nome}`) + l('Conta ou cartão', J.esc(t.pag || ''))}${l('Forma', J.esc(t.forma || ''))}${l('Identificação', J.esc(t.ident || ''))}
      ${rec ? l('Previsto', J.fmt(t.valor)) + l('Recebido', J.fmt(t.recebido)) : ''}${t.parcela ? l('Compra', `${J.fmt(t.total)} em ${t.n}x`) : ''}${t.fixa && t.cada > 1 ? l('Repete', J.nomeCada(t.cada)) : ''}${cart ? l('Fatura', `vence ${J.dia(J.vencimentoDe(t))}`) : ''}${tr ? '' : l('Situação', rec ? J.statusRec(t) : J.statusDesp(t))}${l('Observações', J.esc(t.obs || ''))}</dl>
      <div id="anx" class="anx" data-dono="${o.lista}:${o.item.id}" data-ler="1"></div>`;
    const at = `data-ch="${o.chave}"`, acs = `<div class="det-a">${!rec && !tr ? J.btn(t.pago ? 'Marcar pendente' : 'Marcar pago', 'pago', { cls: 'ghost sm', ic: 'check', attrs: at }) : ''}${rec ? J.btn('Informar recebido', 'receber', { cls: 'ghost sm', ic: 'check', attrs: at }) : ''}${J.btn('Editar', 'editar', { cls: 'ghost sm', ic: 'edit', attrs: at })}${J.btn('Duplicar', 'duplicar', { cls: 'ghost sm', ic: 'copy', attrs: at })}${J.btn(o.tipo === 'recorrente' ? 'Encerrar ou excluir' : o.tipo === 'parcelado' ? 'Cancelar ou excluir' : 'Excluir', 'excluir', { cls: 'danger sm', ic: 'trash', attrs: at })}</div>`;
    return J.janela(J.esc(t.desc), det + acs, 'det');
  };
  J.acoes.detalhe = (b) => { u.modal = { nome: 'detalhe', ch: b.getAttribute('data-ch') }; };

  J.pedirExclusao = async (ch) => {
    const o = J.itemDe(ch); if (!o) return;
    const nome = `"${o.item.desc}"`, mes = J.nomeMes(o.m).toLowerCase(); let r = null;
    if (o.tipo === 'recorrente') r = await J.perguntar({ titulo: `Parar ${nome}?`, texto: `Encerrar tira o lançamento de ${mes} em diante e mantém os meses anteriores. Excluir apaga de todos os meses.`, botoes: [{ v: 'fim', rot: `Encerrar em ${mes}` }, { v: 'tudo', rot: 'Excluir de todos', cls: 'danger' }] });
    else if (o.tipo === 'parcelado') r = await J.perguntar({ titulo: `Cancelar ${nome}?`, texto: `Cancelar tira as parcelas de ${mes} em diante das faturas. Excluir apaga a compra inteira, com as parcelas passadas.`, botoes: [{ v: 'fim', rot: `Cancelar de ${mes} em diante` }, { v: 'tudo', rot: 'Excluir a compra', cls: 'danger' }] });
    else if (await J.confirmar(`Excluir ${nome}?`, `${J.fmtReal(o.item.valor)} em ${J.dataLonga(o.item.data)}. Dá para desfazer logo depois ou restaurar pelo histórico.`, 'Excluir', true)) r = 'tudo';
    if (!r) return;
    const snap = J.foto(); let msg = 'Excluído.';
    if (r === 'fim' && o.tipo === 'recorrente') { J.encerrarFixa(o.item.id, o.m); msg = 'Encerrado.'; } else if (r === 'fim') { J.cancelarParcelas(o.item.id, o.m); msg = 'Parcelas restantes canceladas.'; } else J.excluir(o.lista, o.item.id);
    u.modal = null; J.mudou(msg, snap);
  };
  J.acoes.excluir = (b) => { J.pedirExclusao(b.getAttribute('data-ch')); return false; };
  J.acoes.pago = (b) => { const snap = J.foto(), o = J.itemDe(b.getAttribute('data-ch')); if (!J.alternarPago(b.getAttribute('data-ch'))) return false; J.mudou(o.mov.pago ? 'Marcado como pendente.' : 'Marcado como pago.', snap); return false; };

  /* ---- quanto entrou ---- */
  J.acoes.receber = (b) => { u.modal = { nome: 'receber', ch: b.getAttribute('data-ch') }; };
  J.modais.receber = (md) => { const o = J.itemDe(md.ch); if (!o || !o.mov) return ''; return J.janela('Quanto entrou?', `<form class="form" data-form="receber"><p class="muted full">${J.esc(o.mov.desc)} · previsto ${J.fmt(o.mov.valor)} em ${J.nomeMes(o.m).toLowerCase()}</p>${J.campo('Valor recebido (R$)', J.money('valor', o.mov.recebido || o.mov.valor), 'full')}<p class="muted sm full">Deixe zero se ainda não entrou.</p><div class="m-act"><button type="button" class="btn ghost" data-act="fechar">Cancelar</button><button class="btn" type="submit">Salvar</button></div></form>`); };
  J.envios.receber = (g) => { const o = J.itemDe(u.modal.ch); if (!o) return; const snap = J.foto(), v = Math.max(0, J.parse(g('valor'))); if (o.tipo === 'recorrente') (J.dados.recebidos[o.m] = J.dados.recebidos[o.m] || {})[o.item.id] = v; else o.item.recebido = v; J.registrar('recebeu', o.lista, { desc: o.item.desc, valor: v }); u.modal = null; J.mudou('Recebimento salvo.', snap); return false; };

  /* ---- pagar fatura ---- */
  J.acoes.pagarfat = (b, id) => { u.modal = { nome: 'pagarfat', id, m: b.getAttribute('data-m') || u.mes }; };
  J.modais.pagarfat = (md) => {
    const c = J.porId(J.dados.cartoes, md.id); if (!c) return ''; const f = J.fatura(c, md.m), contas = J.dados.contas.map((x) => [x.nome, `${x.nome} · ${J.fmt(J.saldoConta(x, J.MES_ATUAL))}`]);
    return J.janela('Pagar fatura', `<form class="form" data-form="pagarfat"><div class="full"><div class="det-v num">${J.fmt(f.aberto)}</div><p class="muted">${J.esc(c.nome)} · fatura de ${J.nomeMes(md.m).toLowerCase()} · vence ${J.dia(f.venc)}</p></div>${contas.length ? J.campo('Sair de qual conta?', `<select name="conta">${J.opts(contas.concat([['', 'Nenhuma: só marcar como paga']]), J.contaPadrao())}</select>`, 'full') : '<p class="muted sm full">Cadastre suas contas para o pagamento descontar do saldo.</p>'}<p class="muted sm full">O Jarvis só registra que você pagou. O pagamento de verdade é feito no app do seu banco.</p><div class="m-act"><button type="button" class="btn ghost" data-act="fechar">Cancelar</button><button class="btn" type="submit">Marcar como paga</button></div></form>`);
  };
  J.envios.pagarfat = (g) => { const c = J.porId(J.dados.cartoes, u.modal.id), snap = J.foto(), m = u.modal.m, v = J.pagarFatura(c, m, g('conta')); J.registrar('pagou', 'cartoes', { nome: `Fatura ${c.nome} de ${J.nomeMes(m).toLowerCase()}`, valor: v }); u.modal = null; J.mudou(`Fatura do ${c.nome} marcada como paga.`, snap); return false; };

  /* ---- anexos no formulário e no detalhe ---- */
  let urls = [];
  J.mostrarAnexos = () => {
    const el = document.getElementById('anx'); urls.forEach((x) => URL.revokeObjectURL(x)); urls = [];
    if (!el || !el.getAttribute('data-dono')) return; const dono = el.getAttribute('data-dono'), ler = el.hasAttribute('data-ler');
    J.anexos.listar(dono).then((l) => {
      if (!document.contains(el)) return; const it = J.porId(J.dados[dono.split(':')[0]] || [], +dono.split(':')[1]);
      if (!l.length) { if (it && it.anx) el.innerHTML = `<p class="muted sm">${J.plural(it.anx, 'anexo ficou', 'anexos ficaram')} no aparelho em que foi adicionado.</p>`; return; }
      el.innerHTML = l.map((a) => { let m = J.svg('file', 26); if (/^image\//.test(a.tipo)) { const x = URL.createObjectURL(a.blob); urls.push(x); m = `<img src="${x}" alt="">`; } return `<div class="anx-i"><button type="button" data-act="anxver" data-id="${a.id}" aria-label="Abrir ${J.esc(a.nome)}">${m}</button><small>${J.esc(a.nome)}</small>${ler ? '' : `<button type="button" class="anx-x" data-act="anxdel" data-id="${a.id}" aria-label="Remover ${J.esc(a.nome)}">${J.svg('x', 13, 2.4)}</button>`}</div>`; }).join('');
    });
  };
  J.acoes.anxver = (b, id) => { J.anexos.pegar(id).then((a) => { if (!a) return; if (/^image\//.test(a.tipo)) { const x = URL.createObjectURL(a.blob), v = document.createElement('div'); v.className = 'visor'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', a.nome); v.innerHTML = `<img src="${x}" alt="${J.esc(a.nome)}"><button type="button" class="icon-btn" aria-label="Fechar">${J.svg('x')}</button>`; v.addEventListener('click', (e) => { e.stopPropagation(); v.remove(); URL.revokeObjectURL(x); }); document.body.appendChild(v); v.querySelector('button').focus(); } else J.baixar(a.nome, a.blob, a.tipo); }); return false; };
  J.acoes.anxdel = (b, id) => { J.confirmar('Remover este anexo?', 'Ele sai só deste aparelho e não dá para desfazer.', 'Remover', true).then((ok) => { if (!ok) return; const dono = document.getElementById('anx').getAttribute('data-dono').split(':'), it = J.porId(J.dados[dono[0]], +dono[1]); J.anexos.remover(id).then(() => { if (it) { it.anx = Math.max(0, (it.anx || 1) - 1); if (!it.anx) delete it.anx; J.salvar(); } b.closest('.anx-i').remove(); }); }); return false; };
})(window.J);
