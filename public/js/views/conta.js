/* Jarvis Finance · Notificações, Histórico de alterações e Configurações */
'use strict';
(function (J) {
  const u = J.ui;
  const dataHora = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }); };

  /* ---- Notificações ---- */
  J.views.notificacoes = () => {
    const c = J.notif.cfg(), todas = J.notif.lista(), lidas = J.dados.config.lidas, t = u.notTipo || '', l = todas.filter((a) => !t || a.tipo === t).sort((a, b) => !!lidas[a.chave] - !!lidas[b.chave]), novas = todas.filter((a) => !lidas[a.chave]).length;
    const tipos = [['', 'Todas']].concat(Object.keys(J.notif.TIPOS).filter((k) => todas.some((a) => a.tipo === k)).map((k) => [k, J.notif.TIPOS[k]]));
    const lista = l.length ? `<div class="nots">${l.map((a) => `<button type="button" class="notif-i ${a.tom}${lidas[a.chave] ? ' lida' : ''}" data-act="abrirnot" data-c="${J.esc(a.chave)}"><span class="ni-ic">${J.svg(a.ic, 16)}</span><span><b>${J.esc(a.t)}</b><small>${J.esc(a.d)}</small></span>${lidas[a.chave] ? '' : '<i class="nova" aria-label="nova"></i>'}</button>`).join('')}</div>` : J.vazioBox('Nada para avisar agora.', '', 'bell');
    const tg = (k, rot, aj) => J.tgl(k, rot, c[k], 'data-muda="nottg"', aj), sel = (k, rot, ops) => J.campo(rot, `<select name="${k}" data-muda="notsel">${J.opts(ops, String(c[k]))}</select>`), srv = J.nuvem.pushAtivo();
    return `${J.secao(novas ? J.plural(novas, 'aviso novo', 'avisos novos') : 'Avisos', (tipos.length > 2 ? J.seg('Tipo', tipos, t, 'nottipo', 'rola') : '') + lista, novas ? '<button type="button" class="link" data-act="lertodas">Marcar tudo como lido</button>' : '')}
      <div class="grid g2">${J.secao('O que avisar', `<div class="cfg">${tg('venc', 'Contas a vencer e vencidas')}${tg('faturas', 'Faturas dos cartões')}${sel('dias', 'Aviso antecipado', [[0, 'Só no dia'], [1, '1 dia antes'], [2, '2 dias antes'], [3, '3 dias antes'], [5, '5 dias antes'], [7, '7 dias antes']])}${tg('orc', 'Orçamento', 'aos 80%, ao passar e quando o ritmo indica que vai passar')}${tg('metas', 'Metas', 'prazo chegando, sem contribuição e meta batida')}${tg('rec', 'Recorrentes', 'cobranças novas que se repetem e aumentos')}${tg('radar', 'Radar', 'duplicidades e gastos fora do padrão')}${tg('saldo', 'Saldo ficando negativo em 30 dias', 'estimativa')}${tg('semanal', 'Resumo da semana', 'às segundas')}${tg('mensal', 'Resumo do mês', 'no dia 1º')}${tg('backup', 'Lembrete de backup', 'só se a nuvem não estiver em dia')}</div>`)}
      ${J.secao('Por onde avisar', `<ul class="canais"><li>${J.svg('bell', 18)}<div><b>Dentro do Jarvis</b><small>Sempre ligado: esta tela e o sino no topo.</small></div>${J.pill('Ligado', 'ok')}</li><li>${J.svg('user', 18)}<div><b>Neste aparelho</b><small>Aparece quando o Jarvis está aberto ou volta para a tela.</small></div>${J.notif.ligado() ? J.pill('Ligado', 'ok') : J.pill('Desligado', 'neutro')}</li><li>${J.svg('upload', 18)}<div><b>Pelo servidor, às 10h</b><small>Vencimentos, faturas e resumos, mesmo com o app fechado.</small></div>${srv ? J.pill('Ligado', 'ok') : J.pill('Precisa de login', 'neutro')}</li></ul>${sel('freq', 'Frequência no aparelho', [['imediato', 'Assim que acontecer'], ['diario', 'Um aviso por dia, com tudo junto']])}${J.notif.painel()}<p class="muted sm">E-mail e WhatsApp não estão integrados, por isso não aparecem como opção.</p>`)}</div>`;
  };
  Object.assign(J.acoes, {
    nottipo: (b) => { u.notTipo = b.getAttribute('data-v'); }, lertodas: () => { J.notif.lerTodas(); },
    abrirnot: (b) => { const a = J.notif.lista().find((x) => x.chave === b.getAttribute('data-c')); if (!a) return true; J.dados.config.lidas[a.chave] = J.HOJE; J.salvar(); if (a.de) { J.abrirExtrato({ per: 'livre', de: a.de, ate: a.ate }); return false; } J.ir(a.ir); return false; }
  });
  const reagendar = () => { if (J.nuvem.logado()) J.nuvem.agendar().catch(() => null); };
  J.escolheu.nottg = (el) => { J.notif.cfg()[el.name] = el.checked; J.salvar(); reagendar(); J.render(); };
  J.escolheu.notsel = (el) => { J.notif.cfg()[el.name] = el.name === 'dias' ? +el.value : el.value; J.salvar(); reagendar(); J.render(); };

  /* ---- Histórico ---- */
  const LST = { receitas: 'receita', despesas: 'despesa', fixas: 'recorrente', parcelas: 'compra parcelada', atrasadas: 'dívida', contas: 'conta', cartoes: 'cartão', metas: 'meta', transferencias: 'transferência' };
  const IC = { criou: 'plus', editou: 'edit', excluiu: 'trash', restaurou: 'undo', importou: 'upload', pagou: 'check', quitou: 'check' };
  J.views.historico = () => {
    const h = J.dados.historico, vis = h.slice(0, u.histN || 40), er = J.erros();
    const linha = (x, i) => { const pode = x.acao === 'excluiu' && x.antes && LST[x.lista] && !J.porId(J.dados[x.lista], x.antes.id), mud = x.acao === 'editou' && x.antes ? (x.antes.valor != null ? x.antes.valor : x.antes.total != null ? x.antes.total : x.antes.alvo) : null; return `<li><span class="mov-ic">${J.svg(IC[x.acao] || 'clock', 16)}</span><div><b>${J.esc(x.desc || 'Dados')}</b><small>${J.esc(x.acao)} ${LST[x.lista] || ''} · ${dataHora(x.em)}${mud != null && J.cent(mud) !== J.cent(x.valor) ? ` · de ${J.fmt(mud)}` : ''}</small></div>${x.valor ? `<b class="num">${J.fmt(x.valor)}</b>` : ''}${pode ? J.btn('Restaurar', 'histrest', { cls: 'sm ghost', attrs: `data-i="${i}"` }) : ''}</li>`; };
    return `${J.secao('O que mudou', h.length ? `<p class="muted sm">As últimas 200 alterações. Itens excluídos podem voltar daqui.</p><ul class="bills">${vis.map(linha).join('')}</ul>${h.length > vis.length ? `<div class="pager">${J.btn('Mostrar mais', 'histmais', { cls: 'sm ghost' })}</div>` : ''}` : J.vazioBox('As próximas alterações aparecem aqui.', '', 'clock'))}
      ${er.length ? J.secao('Erros registrados neste aparelho', `<p class="muted sm">Ajudam a corrigir problemas. Não saem daqui e não guardam seus valores.</p><ul class="bills">${er.slice(0, 10).map((e) => `<li><div><b>${J.esc(e.msg)}</b><small>${dataHora(e.em)} · ${J.esc(e.onde)}</small></div></li>`).join('')}</ul>`, '<button type="button" class="link" data-act="limparerros">Limpar</button>') : ''}`;
  };
  Object.assign(J.acoes, { histmais: () => { u.histN = (u.histN || 40) + 40; }, histrest: (b) => { const s = J.foto(); if (!J.restaurarHistorico(+b.getAttribute('data-i'))) { J.toast('Este item já está de volta.'); return false; } J.mudou('Restaurado.', s); return false; }, limparerros: () => { localStorage.removeItem('jarvis-erros'); } });

  /* ---- Configurações ---- */
  J.modais.categoria = (md) => { const c = md.id ? J.CAT[md.id] : null, cor = md.cor || (c ? c.cor : J.CORES_CAT[J.dados.config.cats.length % J.CORES_CAT.length]); return J.janela(c ? 'Editar categoria' : 'Nova categoria', `<form class="form" data-form="categoria" novalidate>${J.campo('Nome', J.inp('nome', `required maxlength="40" placeholder="Ex.: Pets" value="${J.esc(md.nome != null ? md.nome : c ? c.nome : '')}"`), 'full')}<div class="fld full"><span>Cor</span><div class="cores" role="radiogroup" aria-label="Cor">${J.CORES_CAT.map((x, i) => `<label style="--c:${x}"><input type="radio" name="cor" value="${x}" ${x === cor ? 'checked' : ''} aria-label="Cor ${i + 1}"><i></i></label>`).join('')}</div></div><div class="m-act">${c ? J.btn('Excluir', 'delcat', { cls: 'danger', attrs: `data-c="${c.id}"` }) : ''}${J.btn('Cancelar', 'fechar', { cls: 'ghost' })}<button class="btn" type="submit">Salvar</button></div></form>`); };
  J.envios.categoria = (g, fd, f) => {
    const nome = J.limpaNome(g('nome')), id = u.modal.id, c = J.dados.config; if (!nome || J.CATS.some((x) => x.id !== id && J.semAcento(x.nome) === J.semAcento(nome))) { J.erroForm(f, { nome: nome ? 'Já existe uma categoria com esse nome.' : 'Dê um nome.' }); return false; }
    const snap = J.foto(); if (id) Object.assign(c.cats.find((x) => x.id === id), { nome, cor: g('cor') }); else c.cats.push({ id: 'c' + J.novoId(), nome, cor: g('cor') }); u.modal = null; J.mudou('Categoria salva.', snap); return false;
  };
  Object.assign(J.acoes, {
    novacat: () => { u.modal = { nome: 'categoria' }; }, editcat: (b) => { u.modal = { nome: 'categoria', id: b.getAttribute('data-c') }; },
    delcat: (b) => { const id = b.getAttribute('data-c'), n = J.CAT[id].nome, uso = J.catUsada(id); J.confirmar(`Excluir a categoria "${n}"?`, uso ? 'Os lançamentos que usam essa categoria passam para "Outros".' : '', 'Excluir', true).then((ok) => { if (!ok) return; const s = J.foto(), D = J.dados; [D.despesas, D.fixas, D.parcelas].forEach((l) => l.forEach((x) => { if (x.cat === id) x.cat = 'outros'; })); D.config.cats = D.config.cats.filter((x) => x.id !== id); delete D.config.orc[id]; u.modal = null; J.mudou('Categoria excluída.', s); }); return false; },
    tema: (b) => { J.dados.config.tema = b.getAttribute('data-v'); J.salvar(); },
    backup: () => { J.baixar(`jarvis-backup-${J.HOJE}.json`, J.exportar(), 'application/json').then((ok) => { if (!ok) return; J.dados.config.ultimoBackup = J.HOJE; J.salvar(); J.render(); J.toast('Backup exportado. Guarde em um lugar seguro.'); }); return false; },
    importar: () => { document.getElementById('arquivo').click(); return false; },
    restaurar: async () => { let t = null; try { t = localStorage.getItem(J.CHAVE_COPIA); } catch (e) { /* sem acesso */ } if (!t || !await J.confirmar('Voltar à cópia anterior à atualização?', 'Os dados atuais serão substituídos pela cópia feita antes da versão 5. Exporte um backup antes, se tiver dúvida.', 'Voltar à cópia', true)) return false; const s = J.foto(); J.dados = J.normalizar(JSON.parse(t)); J.mudou('Cópia restaurada.', s); return false; },
    zerar: async () => { if (!await J.confirmar('Apagar todos os dados?', `Apaga lançamentos, contas, cartões, metas e anexos deste aparelho${J.nuvem.logado() ? ' e também da sua conta na nuvem' : ''}. Exporte um backup antes.`, 'Apagar tudo', true)) return false; const s = J.foto(), c = J.dados.config; J.dados = J.vazio(); Object.assign(J.dados.config, { nome: c.nome, tema: c.tema }); u.tab = 'visao'; u.filtro = J.FILTRO(); J.mudou('Tudo apagado.', s); return false; }
  });
  J.escolheu['#arquivo'] = async (el) => {
    const f = el.files[0]; el.value = ''; if (!f) return; if (f.size > 20 * 1024 * 1024) { J.toast('Arquivo grande demais para ser um backup do Jarvis.'); return; }
    let d; try { d = J.lerBackup(await f.text()); } catch (e) { J.toast('Este arquivo não é um backup do Jarvis.'); return; }
    if (J.temDados() && !await J.confirmar('Importar este backup?', 'Os dados atuais serão substituídos pelos do arquivo. Dá para desfazer logo depois.', 'Importar', true)) return;
    const s = J.foto(); J.dados = d; J.registrar('importou', '', { desc: 'Backup' }); u.tab = 'visao'; u.mes = J.MES_ATUAL; u.animar = true; J.mudou('Backup importado.', s);
  };
  J.envios.perfil = (g) => { J.dados.config.nome = g('nome').slice(0, 60); J.salvar(); J.toast('Salvo.'); };
  J.escolheu.cfg = (el) => { const c = J.dados.config, k = el.name; if (k === 'ocultar') c.ocultar = el.checked; else if (k === 'ia') { c.ia.permitido = el.checked; if (!el.checked) J.ia.limpar(); } else if (k === 'meses') { c.meses = +el.value; u.meses = +el.value; } else { c[k] = el.value; if (k === 'periodo') u.per = el.value; } J.salvar(); J.render(); };
  J.escolheu.catoff = (el) => { const c = J.dados.config, i = c.catOff.indexOf(el.name); if (el.checked && i >= 0) c.catOff.splice(i, 1); else if (!el.checked && i < 0) c.catOff.push(el.name); J.salvar(); J.render(); };

  J.views.config = () => {
    const c = J.dados.config, D = J.dados, n = D.receitas.length + D.despesas.length + D.fixas.length + D.parcelas.length + D.transferencias.length, log = J.nuvem.logado(), ia = J.ia.estadoTexto(); J.ia.verificar();
    let copia = false; try { copia = !!localStorage.getItem(J.CHAVE_COPIA); } catch (e) { /* sem acesso */ }
    const cats = J.CATS.filter((x) => x.id !== 'outros' && (x.id !== 'alimentacao' || J.catUsada(x.id))).map((x) => `<li>${J.tgl(x.id, `<i class="dot" style="background:${x.cor}"></i>${x.nome}`, c.catOff.indexOf(x.id) < 0, 'data-muda="catoff"')}${x.propria ? J.icBtn('edit', `Editar ${x.nome}`, 'editcat', `data-c="${x.id}"`) : ''}</li>`).join('');
    const sel = (k, rot, ops, v) => J.campo(rot, `<select name="${k}" data-muda="cfg">${J.opts(ops, v)}</select>`);
    return `<div class="grid g2">
      ${J.secao('Perfil', `<form class="form" data-form="perfil" autocomplete="off">${J.campo('Como devo te chamar?', `<input name="nome" maxlength="60" value="${J.esc(c.nome)}" placeholder="Seu nome">`, 'full')}<div class="m-act"><button class="btn" type="submit">Salvar</button></div></form>`)}
      ${J.secao('Conta e nuvem', J.nuvem.painel())}
      ${J.secao('Aparência', `${J.seg('Tema', [['escuro', 'Escuro'], ['claro', 'Claro'], ['auto', 'Automático']], c.tema, 'tema')}${J.tgl('ocultar', 'Ocultar valores na tela', c.ocultar, 'data-muda="cfg"', 'também esconde os valores nas notificações')}`)}
      ${J.secao('Painel e padrões', `<div class="form">${sel('periodo', 'Período ao abrir', J.PERIODOS, c.periodo)}${sel('meses', 'Meses no gráfico', [[3, '3 meses'], [6, '6 meses'], [12, '12 meses']], c.meses)}${D.contas.length ? sel('contaPadrao', 'Conta usada por padrão', D.contas.map((x) => [x.nome, x.nome]), J.contaPadrao()) : ''}</div><div class="w-steps">${J.btn('Organizar blocos do Início', 'widgets', { cls: 'ghost', ic: 'sliders' })}${J.btn('Notificações', 'tab', { cls: 'ghost', ic: 'bell', attrs: 'data-tab="notificacoes"' })}<span class="so-pc">${J.btn('Atalhos do teclado', 'atalhos', { cls: 'ghost' })}</span></div>`)}
      ${J.secao('Assistente com IA', `<p>${J.pill(ia[1], ia[0])}</p>${ia[2] ? `<p class="muted sm">${ia[2]}</p>` : ''}${J.tgl('ia', 'Permitir o uso da IA', c.ia.permitido, 'data-muda="cfg"', 'envia sua pergunta e só os resultados necessários à Anthropic, que pode guardá-los por até 30 dias')}`)}
      ${J.secao('Categorias', `<p class="muted sm">Desligue as que não usa. As que você já usou continuam nos lançamentos antigos.</p><ul class="cats">${cats}</ul>`, J.btn('Nova', 'novacat', { cls: 'sm', ic: 'plus' }))}
      ${J.secao('Seus dados', `<p class="muted">${log ? 'Salvos neste aparelho e na sua conta' : 'Salvos só neste navegador'}: ${J.plural(n, 'lançamento', 'lançamentos')}, ${J.plural(D.contas.length, 'conta', 'contas')}, ${J.plural(D.cartoes.length, 'cartão', 'cartões')} e ${J.plural(D.metas.length, 'meta', 'metas')}. ${c.ultimoBackup ? `Último arquivo de backup: ${J.dia(c.ultimoBackup)}.` : 'Nenhum arquivo de backup exportado ainda.'}</p><p class="muted sm">Fotos e PDFs anexados ficam só neste aparelho e não entram no backup.</p>
        <div class="w-steps">${J.btn('Exportar backup', 'backup', { ic: 'download' })}${J.btn('Importar', 'importar', { cls: 'ghost', ic: 'upload' })}</div><input type="file" id="arquivo" accept=".json,application/json" hidden aria-label="Arquivo de backup">`)}
      ${J.secao('Zona de cuidado', `<div class="w-steps">${copia ? J.btn('Voltar à cópia anterior à versão 5', 'restaurar', { cls: 'ghost', ic: 'undo' }) : ''}${J.btn('Apagar todos os dados', 'zerar', { cls: 'danger', ic: 'trash' })}</div>`)}
    </div>`;
  };
})(window.J);
