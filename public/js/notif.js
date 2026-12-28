/* Jarvis Finance · app instalável (PWA) e notificações no aparelho
   Os avisos são calculados aqui, no próprio aparelho, a partir dos seus lançamentos.
   Cada aviso sai uma vez só (o registro do que já foi enviado fica neste aparelho). */
'use strict';
(function (J) {
  const CHAVE_ENVIADAS = 'jarvis-notif-enviadas';
  const PADRAO = { ativo: false, venc: true, faturas: true, dias: 1, orc: true, metas: true, rec: true, radar: true, saldo: true, semanal: true, mensal: true, backup: true, freq: 'imediato' };
  const N = J.notif = {};

  N.cfg = () => { const c = J.dados.config; c.notif = Object.assign({}, PADRAO, c.notif || {}); return c.notif; };

  const ehIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  N.instalado = () => !!(window.navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches));

  /* 'ok' | 'ios-fora' (iPhone pelo Safari, sem estar na Tela de Início) | 'sem-suporte' */
  N.suporte = () => {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return 'sem-suporte';
    if (!('Notification' in window)) return ehIOS() && !N.instalado() ? 'ios-fora' : 'sem-suporte';
    return 'ok';
  };
  N.permissao = () => ('Notification' in window ? Notification.permission : 'default');
  N.ligado = () => N.suporte() === 'ok' && N.permissao() === 'granted' && N.cfg().ativo;

  /* ---- service worker ---- */
  let registro = null;
  const registrar = () => {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return Promise.resolve(null);
    if (registro) return Promise.resolve(registro);
    return navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then((r) => { registro = r; return r; }).catch(() => null);
  };

  const mostrar = (titulo, corpo, tag, ir) => registrar().then((r) => {
    const op = { body: corpo, tag, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { ir: ir || '' } };
    if (r && r.showNotification) return r.showNotification(titulo, op);
    if ('Notification' in window) { new Notification(titulo, op); return null; }
    return null;
  });

  /* ---- registro do que já foi avisado ---- */
  const lerEnviadas = () => { try { return JSON.parse(localStorage.getItem(CHAVE_ENVIADAS) || '{}') || {}; } catch (e) { return {}; } };
  const gravarEnviadas = (o) => {
    const lim = J.addDias(J.HOJE, -60);
    Object.keys(o).forEach((k) => { if (o[k] < lim) delete o[k]; });
    try { localStorage.setItem(CHAVE_ENVIADAS, JSON.stringify(o)); } catch (e) { /* ignora */ }
  };

  /* Valores aparecem na tela bloqueada: no modo discreto eles ficam de fora */
  const v = (x) => (J.dados.config.ocultar ? '' : ' · ' + J.fmtReal(x));
  const quando = (n) => (n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`);

  /* Central de notificações: tudo o que merece aviso agora, conforme o que você ligou.
     A chave é única por fato (conta + data, categoria + mês…): o mesmo aviso nunca aparece nem é enviado duas vezes. */
  N.TIPOS = { venc: 'Vencimentos', faturas: 'Faturas', orc: 'Orçamento', metas: 'Metas', rec: 'Recorrentes', radar: 'Radar', saldo: 'Saldo', resumo: 'Resumos', backup: 'Backup' };
  N.lista = () => {
    const c = N.cfg(), D = J.dados, out = [], m = J.MES_ATUAL, dias = Math.max(0, Math.min(7, +c.dias || 0)); if (!J.temDados()) return out;
    const add = (chave, tipo, tom, ic, t, d, ir, extra) => out.push(Object.assign({ chave, tipo, tom, ic, t, d, ir }, extra)), val = (x) => (D.config.ocultar ? '' : ' · ' + J.fmtReal(x));
    const conta = (d, vencida) => {
      const tipo = d.fatura ? 'faturas' : 'venc'; if (!c[tipo]) return; const n = J.diasAte(d.data), ir = d.fatura ? 'cartoes' : 'calendario';
      if (vencida) add(`vencida:${d.id}:${d.data}`, tipo, 'erro', d.fatura ? 'card' : 'alert', `${d.desc} venceu em ${J.dia(d.data)}`, `Sem pagamento marcado${val(d.valor)}. Se já pagou, marque no Jarvis.`, ir, { prazo: true });
      /* no dia do vencimento sai um segundo aviso, mesmo que o antecipado já tenha saído */
      else add(`venc:${d.id}:${d.data}:${n === 0 ? 'dia' : 'antes'}`, tipo, n <= 1 ? 'aviso' : 'neutro', d.fatura ? 'card' : 'clock', `${d.desc} vence ${quando(n)}`, `${J.dia(d.data)}${d.fatura ? '' : ` · ${d.pag || ''}`}${val(d.valor)}`, ir, { prazo: true });
    };
    J.contasVencidas().forEach((d) => conta(d, true)); J.proximasContas(Math.max(dias, 0)).forEach((d) => conta(d, false));
    if (c.orc) {
      J.usoOrcamento(m).filter((r) => r.uso >= 0.8).forEach((r) => { const p = r.uso > 1; add(`orc${p ? 100 : 80}:${r.c.id}:${m}`, 'orc', p ? 'erro' : 'aviso', 'wallet', p ? `${r.c.nome} passou do orçamento` : `${r.c.nome} em ${Math.round(r.uso * 100)}% do orçamento`, D.config.ocultar ? `Limite de ${J.mesNome(m).toLowerCase()}.` : p ? `${J.fmtReal(r.total - r.orc)} acima do limite de ${J.fmtReal(r.orc)}.` : `Restam ${J.fmtReal(r.orc - r.total)} para ${J.mesNome(m).toLowerCase()}.`, 'planejamento'); });
      if (J.analise) J.analise(m).ritmo.filter((r) => r.gasto <= r.orc).forEach((r) => add(`ritmo:${r.c.id}:${m}`, 'orc', 'aviso', 'trend', `${r.c.nome}: no ritmo atual passa do limite`, `Fecharia ${J.mesNome(m).toLowerCase()}${D.config.ocultar ? ' acima do limite' : ` em ${J.fmtReal(r.proj)}, limite de ${J.fmtReal(r.orc)}`} (estimativa).`, 'planejamento'));
    }
    if (c.metas) D.metas.forEach((g) => {
      const p = J.planoMeta(g), n = g.prazo ? J.diasAte(J.dataNoMes(g.prazo, 31)) : null, mes = (g.aportes || []).some((a) => a.data.slice(0, 7) === m && a.valor > 0);
      if (p.atingida) { if (g.conquistadaEm && J.diasAte(g.conquistadaEm) >= -7) add(`meta-ok:${g.id}:${g.conquistadaEm}`, 'metas', 'ok', 'target', `Meta batida: ${g.nome}`, 'Parabéns! Você chegou ao valor planejado.', 'metas'); }
      else if (p.vencida) add(`meta-fim:${g.id}:${g.prazo}`, 'metas', 'aviso', 'target', `O prazo da meta ${g.nome} passou`, `Faltam${val(p.falta).replace(' · ', ' ') || ' valores'}. Defina uma nova data.`, 'metas');
      else if (n != null && n <= 30) add(`meta-perto:${g.id}:${g.prazo}`, 'metas', 'aviso', 'target', `${g.nome}: prazo termina em ${J.plural(n, 'dia', 'dias')}`, `Ainda falta guardar${val(p.falta).replace(' · ', ' ')}.`, 'metas');
      else if (p.porMes && !mes && J.HOJE_DIA >= 20) add(`meta-mes:${g.id}:${m}`, 'metas', 'neutro', 'target', `${g.nome} ainda sem contribuição neste mês`, `Para cumprir o prazo, guarde${val(p.porMes).replace(' · ', ' ') || ' um pouco'} por mês.`, 'metas');
    });
    const rd = J.radar ? J.radar() : [];
    if (c.rec) rd.filter((r) => r.tipo === 'rec' || r.tipo === 'aumento').forEach((r) => add(`radar:${r.id}`, 'rec', r.tom, r.ic, r.t, D.config.ocultar ? 'Toque para ver no Radar.' : r.d, 'radar'));
    if (c.radar) rd.filter((r) => ['dup', 'cresc', 'fora'].indexOf(r.tipo) >= 0).forEach((r) => add(`radar:${r.id}`, 'radar', r.tom === 'erro' ? 'aviso' : r.tom, r.ic, r.t, D.config.ocultar ? 'Toque para ver no Radar.' : r.d, 'radar'));
    if (c.saldo) { const fx = J.fluxoProjetado(30); if (fx.negativo) add(`fluxo:${fx.negativo.data}`, 'saldo', 'erro', 'trend', `Dia ${J.dia(fx.negativo.data)} o saldo fica negativo`, `Projeção dos próximos 30 dias${D.config.ocultar ? '' : `: ${J.fmtReal(fx.negativo.v)}`} (estimativa).`, 'fluxo'); }
    if (J.resumoPeriodo) {
      const s = J.semanaDe(J.addDias(J.HOJE, -7)), am = J.addMeses(m, -1), oc = 'Toque para ver no Jarvis.';
      if (c.semanal) { const r = J.resumoPeriodo(s.ini, s.fim); if (r.n) add(`semana:${s.ini}`, 'resumo', 'neutro', 'calendar', `Resumo da semana de ${J.dia(s.ini)} a ${J.dia(s.fim)}`, D.config.ocultar ? oc : J.textoResumo(r), 'lancamentos', { de: s.ini, ate: s.fim }); }
      if (c.mensal) { const r = J.resumoPeriodo(am + '-01', J.dataNoMes(am, 31)); if (r.n) add(`mes:${am}`, 'resumo', 'neutro', 'chart', `Resumo de ${J.nomeMes(am).toLowerCase()}`, D.config.ocultar ? oc : J.textoResumo(r), 'relatorios', { de: am + '-01', ate: J.dataNoMes(am, 31) }); }
    }
    if (c.backup && J.backupAtrasado()) add(`backup:${Math.floor(Date.parse(J.HOJE + 'T12:00') / 6048e5)}`, 'backup', 'neutro', 'download', 'Hora do backup semanal', D.config.ultimoBackup ? `Último em ${J.dia(D.config.ultimoBackup)}. Exporte uma cópia ou entre na sua conta.` : 'Seus dados ficam só neste aparelho. Exporte uma cópia ou entre na sua conta.', 'config');
    return out;
  };
  /* o que você já leu na central */
  J.naoLidas = () => { const l = J.dados.config.lidas; try { return N.lista().filter((a) => !l[a.chave]).length; } catch (e) { J.erro(e, 'notificações'); return 0; } };
  N.lerTodas = () => { const l = J.dados.config.lidas, vivos = N.lista(); vivos.forEach((a) => { l[a.chave] = l[a.chave] || J.HOJE; }); const lim = J.addDias(J.HOJE, -120); Object.keys(l).forEach((k) => { if (l[k] < lim && !vivos.some((a) => a.chave === k)) delete l[k]; }); J.salvar(); };

  /* O que vira notificação no aparelho. Com o servidor ligado, vencimento sai só por lá (sem duplicar).
     Na frequência diária, tudo do dia sai num aviso só. */
  N.pendentes = (enviadas) => {
    const srv = J.nuvem && J.nuvem.pushAtivo(), c = N.cfg(), l = N.lista().filter((a) => !(enviadas || {})[a.chave] && !(srv && (a.prazo || a.tipo === 'saldo')));
    if (c.freq === 'diario' && l.length > 1) { if ((enviadas || {})[`dia:${J.HOJE}`]) return []; return [{ chave: `dia:${J.HOJE}`, titulo: `${l.length} avisos do Jarvis hoje`, corpo: l.slice(0, 4).map((a) => a.t).join('; ') + (l.length > 4 ? '…' : ''), ir: 'notificacoes', inclui: l.map((a) => a.chave) }]; }
    if (l.length > 3) return [{ chave: `lote:${l[0].chave}`, titulo: `${l.length} avisos novos`, corpo: l.slice(0, 4).map((a) => a.t).join('; ') + '…', ir: 'notificacoes', inclui: l.map((a) => a.chave) }];
    return l.map((a) => ({ chave: a.chave, titulo: a.t, corpo: a.d, ir: a.ir }));
  };

  /* Agenda para o servidor: avisos às 10h (horário de Brasília) nos próximos dias.
     Faturas de cartão cadastrado saem agrupadas no vencimento da fatura; as outras contas, agrupadas por dia.
     A agenda é refeita a cada mudança: marcou como paga, o aviso some. */
  N.HORA = '10:00';
  N.agenda = (dias) => {
    const c = N.cfg(), D = J.dados, out = [];
    dias = dias || 45;
    const hoje = J.HOJE, fim = J.addDias(hoje, dias), agora = Date.now();
    const quandoEnviar = (data) => `${data}T${N.HORA}:00-03:00`;
    const add = (data, tag, titulo, corpo, ir) => { const t = quandoEnviar(data); if (Date.parse(t) > agora - 3600e3) out.push({ enviar_em: t, tag, titulo, corpo, ir }); };
    if (c.venc || c.faturas) {
      const grupos = {};
      J.abertas(fim.slice(0, 7)).forEach((d) => {
        const k = d.fatura ? J.porId(D.cartoes, d.cid) : null, chave = k ? `${d.data}|c${k.id}` : `${d.data}|contas`;
        if (k ? !c.faturas : !c.venc) return;
        const g = grupos[chave] = grupos[chave] || { data: d.data, cartao: k, itens: [] };
        if (k) g.itens.push(...d.itens); else g.itens.push(d);
      });
      const ontem = J.addDias(hoje, -1), antes = Math.max(0, Math.min(7, +c.dias || 0));
      Object.keys(grupos).sort().forEach((chave) => {
        const g = grupos[chave]; if (g.data < ontem || g.data > fim) return;
        const n = g.itens.length, total = J.soma(g.itens), umSo = !g.cartao && n === 1;
        const nome = g.cartao ? `Fatura ${g.cartao.nome}` : umSo ? g.itens[0].desc : `${n} contas`;
        const plural = !g.cartao && n > 1;
        const lista = g.cartao ? `${n} ${n === 1 ? 'lançamento' : 'lançamentos'}` : umSo ? (g.itens[0].pag || '') : g.itens.slice(0, 4).map((d) => d.desc).join(', ') + (n > 4 ? '…' : '');
        const tagBase = `ag:${chave.replace('|', ':')}`;
        add(g.data, `${tagBase}:dia`, `${nome} ${plural ? 'vencem' : 'vence'} hoje`, `${lista}${v(total)}`, g.cartao ? 'cartoes' : 'despesas');
        if (antes > 0) { const pre = J.addDias(g.data, -antes); if (pre >= hoje) add(pre, `${tagBase}:pre${antes}`, `${nome} ${plural ? 'vencem' : 'vence'} ${quando(antes)}`, `Dia ${J.dia(g.data)} · ${lista}${v(total)}`, g.cartao ? 'cartoes' : 'despesas'); }
        add(J.addDias(g.data, 1), `${tagBase}:atraso`, `${nome}: ${plural ? 'venceram' : 'venceu'} ontem`, `Ainda sem pagamento marcado${v(total)}. Se já pagou, marque no Jarvis para eu parar de avisar.`, g.cartao ? 'cartoes' : 'despesas');
      });
      const venc = J.contasVencidas().filter((d) => d.data < ontem && (d.fatura ? c.faturas : c.venc));
      if (venc.length) {
        const amanha = J.addDias(hoje, 1), total = J.soma(venc);
        [hoje, amanha].forEach((dia) => add(dia, `ag:vencidas:${dia}`, `${venc.length} ${venc.length === 1 ? 'conta vencida' : 'contas vencidas'} sem pagamento marcado`, venc.slice(0, 4).map((d) => d.desc).join(', ') + (venc.length > 4 ? '…' : '') + v(total) + '. Se já pagou, marque no Jarvis.', 'despesas'));
      }
    }
    if (c.saldo) {
      const fx = J.fluxoProjetado(30);
      if (fx.negativo && fx.negativo.data > hoje) add(J.addDias(fx.negativo.data, -1), `ag:fluxo:${fx.negativo.data}`, 'Amanhã o saldo fica negativo', `Pela projeção${J.dados.config.ocultar ? '' : `, chega a ${J.fmtReal(fx.negativo.v)}`} (estimativa). Veja o fluxo de caixa no Jarvis.`, 'fluxo');
    }
    /* resumos: o servidor avisa que estão prontos; os números são calculados na hora em que você abre */
    if (J.temDados() && c.semanal) for (let i = 1; i <= dias; i++) { const d = J.addDias(hoje, i); if (new Date(d + 'T12:00').getDay() === 1) add(d, `ag:semana:${d}`, 'Seu resumo da semana está pronto', 'Veja quanto entrou, quanto saiu e a maior categoria.', 'notificacoes'); }
    if (J.temDados() && c.mensal) for (let m = J.addMeses(J.MES_ATUAL, 1); m + '-01' <= fim; m = J.addMeses(m, 1)) add(m + '-01', `ag:mes:${m}`, `O resumo de ${J.mesNome(J.addMeses(m, -1)).toLowerCase()} está pronto`, 'Abra para ver o fechamento do mês.', 'notificacoes');
    return out.sort((a, b) => (a.enviar_em < b.enviar_em ? -1 : 1)).slice(0, 300);
  };

  /* Envia o que ainda não foi avisado */
  N.verificar = () => {
    if (!N.ligado()) return Promise.resolve(0);
    const enviadas = lerEnviadas(), novas = N.pendentes(enviadas).filter((a) => !enviadas[a.chave]);
    if (!novas.length) return Promise.resolve(0);
    return Promise.all(novas.map((a) => mostrar(a.titulo, a.corpo, a.chave, a.ir).then(() => { [a.chave].concat(a.inclui || []).forEach((k) => { enviadas[k] = J.HOJE; }); }).catch(() => null)))
      .then(() => { gravarEnviadas(enviadas); return novas.length; });
  };

  /* Pedido de permissão: precisa vir de um toque do usuário */
  N.ativar = () => {
    if (N.suporte() !== 'ok') { J.render(); return; }
    registrar().then(() => Notification.requestPermission()).then((p) => {
      if (p === 'granted') { N.cfg().ativo = true; J.salvar(); J.render(); J.toast('Notificações ativadas.'); N.verificar(); if (J.nuvem && J.nuvem.logado()) J.nuvem.ativarPush().then(() => J.render()); }
      else { J.render(); J.toast(p === 'denied' ? 'Permissão negada. Dá para liberar nos Ajustes do aparelho.' : 'Permissão não concedida.'); }
    }).catch(() => J.toast('Não consegui pedir a permissão neste navegador.'));
  };
  N.desativar = () => { N.cfg().ativo = false; J.salvar(); J.render(); J.toast('Notificações desligadas.'); };
  N.testar = () => mostrar('Jarvis', 'Notificações funcionando. Vou avisar sobre vencimentos, orçamento, saldo e backup.', 'teste', 'config')
    .then(() => J.toast('Notificação de teste enviada.')).catch(() => J.toast('Não consegui mostrar a notificação.'));

  /* Abrir na seção certa ao tocar numa notificação */
  const irPara = (secao) => { if (secao && J.TITULO[secao]) J.ir(secao); };
  N.lerHash = () => {
    const h = location.hash || '';
    if (h.indexOf('#ir=') !== 0) return;
    history.replaceState(null, '', location.pathname + location.search);
    const s = h.slice(4); if (J.TITULO[s]) { J.ui.tab = s; J.ui.animar = true; }
  };
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.tipo === 'ir') irPara(e.data.secao); });

  /* Verifica ao abrir, ao voltar para o app e a cada 30 minutos com ele aberto */
  N.iniciar = () => {
    registrar().then(() => N.verificar());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') N.verificar(); });
    setInterval(N.verificar, 30 * 60 * 1000);
  };

  /* ---- tela de Configurações ---- */
  N.painel = () => {
    const s = N.suporte(), p = N.permissao(), c = N.cfg();
    const srv = J.nuvem && J.nuvem.pushAtivo();
    const nota = srv ? `<p class="muted sm">${J.pill('Servidor ligado', 'ok')} Os vencimentos chegam às 10h (horário de Brasília), mesmo com o Jarvis fechado. Orçamento e backup são conferidos quando você abre o app.</p>`
      : J.nuvem && J.nuvem.logado() ? '<p class="muted sm">Ative as notificações para receber os vencimentos às 10h pelo servidor, mesmo com o Jarvis fechado.</p>'
        : '<p class="muted sm">Sem login, os avisos saem só quando o Jarvis está aberto ou volta para a tela. <b>Entre na sua conta</b> (acima) para receber os vencimentos às 10h mesmo com o app fechado.</p>';
    if (s === 'ios-fora') {
      return `<p class="muted">No iPhone, as notificações só funcionam com o Jarvis instalado na Tela de Início (iOS 16.4 ou mais novo):</p>
        <ol class="passos"><li>No Safari, toque em <b>Compartilhar</b> (o quadrado com a seta).</li><li>Escolha <b>Adicionar à Tela de Início</b> e confirme.</li><li>Abra o Jarvis pelo ícone novo e volte aqui para ativar.</li></ol>
        <p class="muted sm">Se você já tinha um atalho antigo, apague e adicione de novo: o atalho antigo não abre como app.</p>`;
    }
    if (s === 'sem-suporte') return '<p class="muted">Este navegador não oferece notificações. No iPhone, use o Safari e instale o Jarvis na Tela de Início; no Android ou computador, use Chrome, Edge ou Firefox.</p>';
    if (p === 'denied') return '<p class="muted">As notificações foram bloqueadas para o Jarvis. No iPhone: Ajustes &gt; Notificações &gt; Jarvis &gt; Permitir Notificações. No computador, libere nas permissões do site (cadeado ao lado do endereço).</p>';
    if (p !== 'granted' || !c.ativo) {
      return `<p class="muted">Receba avisos de contas vencendo, orçamento chegando no limite, dia em que o saldo fica negativo e lembrete de backup.</p>
        <div class="w-steps"><button type="button" class="btn" data-act="notifon">${J.svg('bell', 18)} Ativar notificações</button></div>${nota}`;
    }
    return `<p class="muted">${J.pill('Ativadas', 'ok')} neste aparelho.</p><div class="w-steps">${J.btn('Enviar um teste', 'notiftest', { cls: 'sm ghost', ic: 'bell' })}${srv ? J.btn('Teste pelo servidor', 'nvteste', { cls: 'sm ghost', ic: 'bell' }) : ''}${J.btn('Desligar', 'notifoff', { cls: 'sm ghost' })}</div>${nota}`;
  };
  Object.assign(J.acoes, { notifon: () => { N.ativar(); return false; }, notifoff: () => { N.desativar(); return false; }, notiftest: () => { N.testar(); return false; }, nvteste: () => { J.nuvem.testarServidor(); return false; } });
})(window.J);
