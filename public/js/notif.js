/* Jarvis Finanças · app instalável (PWA) e notificações no aparelho
   Os avisos são calculados aqui, no próprio aparelho, a partir dos seus lançamentos.
   Cada aviso sai uma vez só (o registro do que já foi enviado fica neste aparelho). */
'use strict';
(function (J) {
  const CHAVE_ENVIADAS = 'jarvis-notif-enviadas';
  const PADRAO = { ativo: false, venc: true, dias: 1, orc: true, backup: true, saldo: true };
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

  /* Lista do que merece aviso agora. Cada item tem uma chave única para não repetir. */
  N.pendentes = () => {
    const c = N.cfg(), D = J.dados, out = [];
    const temDados = D.receitas.length + D.despesas.length + D.fixas.length + D.parcelas.length + D.atrasadas.length > 0;
    if (!temDados) return out;

    if (c.venc && !(J.nuvem && J.nuvem.pushAtivo())) {
      const dias = Math.max(0, Math.min(7, +c.dias || 0));
      const prox = J.proximasContas().filter((d) => J.diasAte(d.data) <= dias);
      if (prox.length > 2) {
        out.push({ chave: `venc-grupo:${J.HOJE}`, titulo: `${prox.length} contas vencem até ${quando(dias)}`, corpo: prox.slice(0, 4).map((d) => `${d.desc} (${J.dia(d.data)})`).join(', ') + (prox.length > 4 ? '…' : '') + v(J.soma(prox)), ir: 'despesas' });
      } else {
        prox.forEach((d) => { const n = J.diasAte(d.data); out.push({ chave: `venc:${d.id}:${d.data}:${J.HOJE}`, titulo: `${d.desc} vence ${quando(n)}`, corpo: `${J.dia(d.data)} · ${d.pag}${v(d.valor)}`, ir: 'despesas' }); });
      }
      const venc = J.contasVencidas();
      if (venc.length > 2) {
        out.push({ chave: `vencidas:${J.HOJE}`, titulo: `${venc.length} contas vencidas sem pagamento marcado`, corpo: venc.slice(0, 4).map((d) => d.desc).join(', ') + (venc.length > 4 ? '…' : '') + v(J.soma(venc)) + '. Se já pagou, marque no Jarvis.', ir: 'despesas' });
      } else {
        venc.forEach((d) => out.push({ chave: `vencida:${d.id}:${d.data}`, titulo: `${d.desc}: venceu em ${J.dia(d.data)}`, corpo: `Ainda sem pagamento marcado${v(d.valor)}. Se já pagou, marque no Jarvis.`, ir: 'despesas' }));
      }
    }

    if (c.orc) {
      J.porCategoria(J.doMes(J.MES_ATUAL).desp).filter((r) => r.orc && r.uso >= 0.8).forEach((r) => {
        const passou = r.uso > 1;
        out.push({
          chave: `orc${passou ? 100 : 80}:${r.c.id}:${J.MES_ATUAL}`,
          titulo: passou ? `${r.c.nome} passou do orçamento` : `${r.c.nome}: ${Math.round(r.uso * 100)}% do orçamento`,
          corpo: passou ? `Gasto do mês acima do limite${J.dados.config.ocultar ? '' : ` em ${J.fmtReal(r.total - r.orc)}`}.` : `Restam${J.dados.config.ocultar ? ' ' : ' ' + J.fmtReal(r.orc - r.total) + ' '}para ${J.mesNome(J.MES_ATUAL).toLowerCase()}.`,
          ir: 'planejamento'
        });
      });
    }

    if (c.orc && J.analise) J.analise(J.MES_ATUAL).ritmo.forEach((r) => out.push({ chave: `ritmo:${r.c.id}:${J.MES_ATUAL}`, titulo: `${r.c.nome}: no ritmo atual passa do limite`, corpo: `Fecharia ${J.mesNome(J.MES_ATUAL).toLowerCase()}${J.dados.config.ocultar ? ' acima do limite' : ` em ${J.fmtReal(r.proj)}, limite de ${J.fmtReal(r.orc)}`} (estimativa).`, ir: 'planejamento' }));
    if (c.saldo) {
      const fx = J.fluxoProjetado(30);
      if (fx.negativo) out.push({ chave: `fluxo:${fx.negativo.data}`, titulo: `Dia ${J.dia(fx.negativo.data)} o saldo fica negativo`, corpo: `Pela projeção dos próximos 30 dias${J.dados.config.ocultar ? '' : `, chega a ${J.fmtReal(fx.negativo.v)}`} (estimativa). Veja o fluxo de caixa no Jarvis.`, ir: 'fluxo' });
    }

    if (c.backup && J.backupAtrasado()) {
      out.push({ chave: `backup:${Math.floor(Date.parse(J.HOJE + 'T12:00') / 6048e5)}`, titulo: 'Hora do backup semanal', corpo: D.config.ultimoBackup ? `Último backup em ${J.dia(D.config.ultimoBackup)}. Seus dados ficam só neste aparelho: exporte uma cópia.` : 'Você ainda não exportou nenhum backup. Seus dados ficam só neste aparelho.', ir: 'config' });
    }
    return out;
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
    if (c.venc) {
      const cartao = {}; D.cartoes.forEach((k) => { cartao[k.nome] = k; });
      const ant = J.doMes(J.addMeses(J.MES_ATUAL, -1));
      let pend = ant.rec.length ? ant.pend.slice() : [];
      for (let m = J.MES_ATUAL; m <= fim.slice(0, 7); m = J.addMeses(m, 1)) pend = pend.concat(J.doMes(m).pend);
      const grupos = {};
      pend.forEach((d) => {
        const k = cartao[d.pag], data = k ? J.fatura(k, d.data.slice(0, 7)).venc : d.data;
        const chave = k ? `${data}|c${k.id}` : `${data}|contas`;
        (grupos[chave] = grupos[chave] || { data, cartao: k, itens: [] }).itens.push(d);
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
      const venc = J.contasVencidas().filter((d) => d.data < ontem);
      if (venc.length) {
        const amanha = J.addDias(hoje, 1), total = J.soma(venc);
        [hoje, amanha].forEach((dia) => add(dia, `ag:vencidas:${dia}`, `${venc.length} ${venc.length === 1 ? 'conta vencida' : 'contas vencidas'} sem pagamento marcado`, venc.slice(0, 4).map((d) => d.desc).join(', ') + (venc.length > 4 ? '…' : '') + v(total) + '. Se já pagou, marque no Jarvis.', 'despesas'));
      }
    }
    if (c.saldo) {
      const fx = J.fluxoProjetado(30);
      if (fx.negativo && fx.negativo.data > hoje) add(J.addDias(fx.negativo.data, -1), `ag:fluxo:${fx.negativo.data}`, 'Amanhã o saldo fica negativo', `Pela projeção${J.dados.config.ocultar ? '' : `, chega a ${J.fmtReal(fx.negativo.v)}`} (estimativa). Veja o fluxo de caixa no Jarvis.`, 'fluxo');
    }
    return out.sort((a, b) => (a.enviar_em < b.enviar_em ? -1 : 1)).slice(0, 300);
  };

  /* Envia o que ainda não foi avisado */
  N.verificar = () => {
    if (!N.ligado()) return Promise.resolve(0);
    const enviadas = lerEnviadas(), novas = N.pendentes().filter((a) => !enviadas[a.chave]);
    if (!novas.length) return Promise.resolve(0);
    return Promise.all(novas.map((a) => mostrar(a.titulo, a.corpo, a.chave, a.ir).then(() => { enviadas[a.chave] = J.HOJE; }).catch(() => null)))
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
  const irPara = (secao) => { if (secao && J.TITULO[secao]) { J.ui.tab = secao; J.ui.animar = true; J.render(); window.scrollTo(0, 0); } };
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
        <div class="w-steps"><button class="btn" data-act="notifon">${J.svg('bell', 18)} Ativar notificações</button></div>${nota}`;
    }
    const tg = (k, txt) => `<label class="tgl"><input type="checkbox" data-act="notifopt" data-k="${k}" ${c[k] ? 'checked' : ''}><span>${txt}</span></label>`;
    const dias = [[0, 'só no dia'], [1, 'também 1 dia antes'], [2, 'também 2 dias antes'], [3, 'também 3 dias antes'], [5, 'também 5 dias antes']];
    return `<p class="muted">${J.pill('Ativadas', 'ok')} neste aparelho.</p>
      <div class="notif-op">
        ${tg('venc', 'Contas e faturas a vencer (às 10h) e vencidas')}
        <label class="fld"><span>Aviso antecipado</span><select data-notif="dias">${dias.map((d) => `<option value="${d[0]}"${+c.dias === d[0] ? ' selected' : ''}>${d[1]}</option>`).join('')}</select></label>
        ${tg('orc', 'Orçamento da categoria a 80% e estourado')}
        ${tg('saldo', 'Saldo ficando negativo nos próximos 30 dias (estimativa)')}
        ${tg('backup', 'Lembrete semanal de backup')}
      </div>
      <div class="w-steps"><button class="btn ghost" data-act="notiftest">${J.svg('bell', 18)} Enviar um teste</button>${srv ? `<button class="btn ghost" data-act="nvteste">${J.svg('bell', 18)} Teste pelo servidor</button>` : ''}<button class="btn ghost" data-act="notifoff">Desligar</button></div>${nota}`;
  };
})(window.J);
