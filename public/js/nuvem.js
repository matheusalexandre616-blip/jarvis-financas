/* Jarvis Finance · conta, sincronização com o banco online (Supabase) e avisos pelo servidor
   - Os dados continuam salvos no aparelho; com login, cada mudança também vai para a nuvem (backup automático).
   - O app calcula os lembretes (vencimentos às 10h etc.) e envia a agenda ao servidor, que dispara as notificações
     na hora marcada, mesmo com o app fechado. */
'use strict';
(function (J) {
  const URL_BASE = 'https://bfpltfhhwmwqnfpmjxpm.supabase.co';
  /* chave pública (anon): só permite o que as regras de segurança do banco deixam, cada um vê apenas os próprios dados */
  const CHAVE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJmcGx0Zmhod213cW5mcG1qeHBtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgzMjA5ODAsImV4cCI6MjExMzg5Njk4MH0.ku6Iw2Ez9d5WUdG7FM80NfkSNp2JJCjXFKxWbIt_-lY';
  const VAPID = 'BHLbG1KP5Hm7PS6W2tjJ1cMcnnsUz9ThsCYJbF7F12-MAsAv4b4lCCi41pXILoJeg5JhVtn4VShZUhsQ-TPdDRE';
  const K_SESSAO = 'jarvis-sessao', K_SINC = 'jarvis-sinc', K_PUSH = 'jarvis-push';
  const NV = J.nuvem = { status: '', ocupado: false };

  const ler = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const gravar = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignora */ } };
  const sinc = () => ler(K_SINC) || {};
  const setSinc = (o) => gravar(K_SINC, Object.assign(sinc(), o));

  NV.sessao = () => ler(K_SESSAO);
  NV.logado = () => !!(NV.sessao() && NV.sessao().refresh_token);
  NV.email = () => (NV.sessao() && NV.sessao().email) || '';
  NV.pushAtivo = () => NV.logado() && !!ler(K_PUSH) && J.notif && J.notif.permissao() === 'granted';
  NV.ultimaSinc = () => sinc().quando || '';

  /* ---- HTTP ---- */
  const pedir = async (caminho, op) => {
    op = op || {}; const ctl = typeof AbortController === 'function' ? new AbortController() : null, tm = ctl && setTimeout(() => ctl.abort(), op.tempo || 20000);
    const h = Object.assign({ apikey: CHAVE, 'Content-Type': 'application/json' }, op.headers || {});
    if (op.token) h.Authorization = 'Bearer ' + op.token;
    let r, txt; try { r = await fetch(URL_BASE + caminho, { method: op.method || 'GET', headers: h, body: op.body ? JSON.stringify(op.body) : undefined, signal: ctl ? ctl.signal : undefined }); txt = await r.text(); } finally { clearTimeout(tm); } let dados = null; try { dados = txt ? JSON.parse(txt) : null; } catch (e) { dados = txt; }
    if (!r.ok) { const er = new Error((dados && (dados.msg || dados.message || dados.error_description || dados.error)) || ('HTTP ' + r.status)); er.status = r.status; throw er; }
    return dados;
  };

  const guardarSessao = (d, email) => gravar(K_SESSAO, { access_token: d.access_token, refresh_token: d.refresh_token, expira: Date.now() + (d.expires_in || 3600) * 1000, email: (d.user && d.user.email) || email, uid: d.user && d.user.id });

  /* token válido (renova quando falta menos de 1 minuto) */
  const token = async () => {
    const s = NV.sessao(); if (!s) throw new Error('sem login');
    if (s.expira - Date.now() > 60000) return s.access_token;
    try {
      const d = await pedir('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh_token } });
      guardarSessao(d, s.email); return d.access_token;
    } catch (e) {
      if (e.status === 400 || e.status === 401) { gravar(K_SESSAO, null); J.render && J.render(); }
      throw e;
    }
  };

  /* chama uma função do servidor com o login da pessoa */
  NV.funcao = async (nome, body) => pedir('/functions/v1/' + nome, { method: 'POST', token: await token(), body, tempo: 120000 });

  const traduzir = (m) => {
    const t = String(m || '');
    if (/invalid login|invalid_credentials/i.test(t)) return 'E-mail ou senha incorretos.';
    if (/already registered|already exists/i.test(t)) return 'Esse e-mail já tem conta. Use Entrar.';
    if (/password should be|weak/i.test(t)) return 'A senha precisa ter pelo menos 8 caracteres.';
    if (/not confirmed/i.test(t)) return 'Confirme o e-mail pelo link que chegou na sua caixa de entrada.';
    if (/could not find the table|does not exist|schema cache/i.test(t)) return 'O banco online ainda não foi preparado. Seus dados continuam salvos neste aparelho.';
    if (/grande demais/i.test(t)) return 'Os dados passaram do tamanho máximo da nuvem.';
    if (/failed to fetch|network|load failed/i.test(t)) return 'Sem conexão com o servidor. Tente de novo.';
    if (/rate limit/i.test(t)) return 'Muitas tentativas. Espere alguns minutos.';
    return t || 'Algo deu errado.';
  };

  /* ---- conta ---- */
  NV.entrar = async (email, senha, criar) => {
    NV.ocupado = true; J.render();
    try {
      if (criar) {
        const d = await pedir('/auth/v1/signup', { method: 'POST', body: { email, password: senha } });
        if (d && d.access_token) guardarSessao(d, email);
      }
      if (!NV.logado()) guardarSessao(await pedir('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password: senha } }), email);
      setSinc({ remoto: null, quando: '' });
      J.toast(criar ? 'Conta criada.' : 'Você entrou.');
      await NV.sincronizar(true); J.ia.verificar(true);
      if (J.notif && J.notif.permissao() === 'granted') await NV.ativarPush();
    } catch (e) { J.toast(traduzir(e.message)); } finally { NV.ocupado = false; J.render(); }
  };

  NV.sair = async () => {
    const r = await J.perguntar({ titulo: 'Sair da conta?', texto: 'Os dados continuam salvos na sua conta. O que fazer com a cópia deste aparelho?', botoes: [{ v: 'manter', rot: 'Sair e manter aqui' }, { v: 'apagar', rot: 'Sair e apagar daqui', cls: 'danger' }] }); if (!r) return;
    if (r === 'apagar') { await NV.sincronizar(false); if (sinc().sujo || NV.status) { J.toast('Há mudanças que ainda não foram para a nuvem. Conecte e tente de novo.'); return; } }
    try {
      const p = ler(K_PUSH), t = await token();
      if (p && p.endpoint) await pedir('/rest/v1/push_inscricoes?endpoint=eq.' + encodeURIComponent(p.endpoint), { method: 'DELETE', token: t });
      await pedir('/auth/v1/logout', { method: 'POST', token: t });
    } catch (e) { /* sai mesmo assim */ }
    gravar(K_SESSAO, null); gravar(K_PUSH, null); gravar(K_SINC, null); gravar('jarvis-ia-status', null); J.ia.limpar(); J.ui.chat = [];
    if (r === 'apagar') { J.dados = J.vazio(); salvarLocal(); gravar(J.CHAVE_COPIA, null); if (J.anexos.apagarTudo) await J.anexos.apagarTudo(); J.ui.tab = 'visao'; }
    J.render(); J.toast('Você saiu da conta.');
  };

  /* ---- sincronização ---- */
  let aplicando = false, timer = null;
  const aparelho = () => (/iPhone/.test(navigator.userAgent) ? 'iPhone' : /iPad/.test(navigator.userAgent) ? 'iPad' : /Android/.test(navigator.userAgent) ? 'Android' : 'Computador');

  const aplicar = (remoto) => {
    aplicando = true;
    J.dados = J.normalizar(remoto.dados); J.salvar();
    aplicando = false; if (!J.ui.modal) J.render();
    setSinc({ remoto: remoto.atualizado_em, quando: new Date().toISOString(), sujo: false });
  };
  /* Só grava por cima da versão que este aparelho conhecia. Se outro aparelho salvou no meio, devolve false. */
  const enviar = async (t, conhecida) => {
    const agora = new Date().toISOString(), corpo = { dados: J.dados, atualizado_em: agora, dispositivo: aparelho() }, H = { Prefer: 'return=representation' }; versaoLocal++; const v = versaoLocal;
    const r = conhecida ? await pedir(`/rest/v1/cofres?select=atualizado_em&user_id=eq.${NV.sessao().uid}&atualizado_em=eq.${encodeURIComponent(conhecida)}`, { method: 'PATCH', token: t, headers: H, body: corpo })
      : await pedir('/rest/v1/cofres?select=atualizado_em', { method: 'POST', token: t, headers: H, body: Object.assign({ user_id: NV.sessao().uid }, corpo) }).catch((e) => { if (e.status === 409) return []; throw e; });
    if (!r || !r.length) return false;
    /* se algo mudou enquanto enviava, continua marcado para o próximo envio */
    setSinc({ remoto: r[0].atualizado_em, quando: agora, sujo: v !== versaoLocal }); return true;
  };
  let versaoLocal = 0, rodando = null;
  const escolher = (quando, texto) => J.perguntar({ titulo: 'Quais dados você quer manter?', texto: `${texto} (salvos em ${new Date(quando).toLocaleString('pt-BR')}). A outra versão será substituída; a da conta fica nas versões anteriores.`, semCancelar: true, botoes: [{ v: 'conta', rot: 'Os da conta' }, { v: 'aqui', rot: 'Os deste aparelho', cls: 'ghost' }] });

  /* uma sincronização por vez: quem chega no meio espera e roda depois */
  NV.sincronizar = (primeira) => { const p = (rodando || Promise.resolve()).then(() => sincronizar(primeira)); rodando = p; return p; };
  const sincronizar = async (primeira, tentativa) => {
    if (!NV.logado() || !navigator.onLine) return;
    try {
      const t = await token(), lista = await pedir('/rest/v1/cofres?select=dados,atualizado_em', { token: t }), remoto = lista && lista[0], st = sinc(); let ok = true;
      if (!remoto) ok = await enviar(t, null);
      else if (primeira || !st.remoto) {
        /* primeiro login neste aparelho */
        if (!J.temDados()) aplicar(remoto);
        else if (JSON.stringify(J.normalizar(JSON.parse(JSON.stringify(remoto.dados)))) === JSON.stringify(J.dados)) setSinc({ remoto: remoto.atualizado_em, quando: new Date().toISOString(), sujo: false });
        else if (await escolher(remoto.atualizado_em, 'Já existem dados na sua conta') === 'conta') aplicar(remoto);
        else ok = await enviar(t, remoto.atualizado_em);
      } else if (remoto.atualizado_em !== st.remoto) {
        if (!st.sujo) aplicar(remoto);
        else if (await escolher(remoto.atualizado_em, 'Seus dados mudaram em outro aparelho e também aqui') === 'conta') aplicar(remoto);
        else ok = await enviar(t, remoto.atualizado_em);
      } else if (st.sujo) ok = await enviar(t, st.remoto);
      else setSinc({ quando: new Date().toISOString() });
      if (!ok && !tentativa) return sincronizar(false, 1); /* alguém salvou no meio: lê de novo */
      NV.status = '';
      await NV.agendar(t);
    } catch (e) { NV.status = traduzir(e.name === 'AbortError' ? 'network' : e.message); }
    if (J.ui.tab === 'config' && !J.ui.modal && !document.activeElement.closest('form')) J.render();
  };

  /* cada salvamento local marca "tem mudança" e envia em 2 segundos */
  const salvarLocal = J.salvar;
  J.salvar = () => {
    salvarLocal();
    if (aplicando || !NV.logado()) return;
    versaoLocal++; setSinc({ sujo: true });
    clearTimeout(timer); timer = setTimeout(() => NV.sincronizar(false), 2000);
  };

  /* ---- avisos pelo servidor ---- */
  NV.agendar = async (t) => {
    if (!NV.logado() || !J.notif) return 0;
    const lista = ler(K_PUSH) ? J.notif.agenda() : [];
    return pedir('/rest/v1/rpc/definir_lembretes', { method: 'POST', token: t || await token(), body: { p_lista: lista } });
  };

  const chaveBytes = (b64) => { const p = '='.repeat((4 - b64.length % 4) % 4), s = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, (c) => c.charCodeAt(0)); };
  const b64 = (buf) => btoa(String.fromCharCode.apply(null, new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  NV.ativarPush = async () => {
    if (!NV.logado() || !('serviceWorker' in navigator) || !('PushManager' in window)) return false;
    try {
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveBytes(VAPID) });
      const t = await token();
      await pedir('/rest/v1/rpc/registrar_push', { method: 'POST', token: t, body: { p_endpoint: sub.endpoint, p_p256dh: b64(sub.getKey('p256dh')), p_auth: b64(sub.getKey('auth')), p_aparelho: aparelho() } });
      gravar(K_PUSH, { endpoint: sub.endpoint, desde: new Date().toISOString() });
      await NV.agendar(t);
      return true;
    } catch (e) { NV.status = 'Não consegui ligar os avisos pelo servidor: ' + traduzir(e.message); return false; }
  };

  NV.testarServidor = async () => {
    try {
      const r = await pedir('/functions/v1/enviar-lembretes', { method: 'POST', token: await token(), body: { teste: true } });
      J.toast(r.enviados ? 'Teste enviado pelo servidor. Deve chegar em segundos.' : 'Nenhum aparelho registrado. Ative as notificações de novo.');
    } catch (e) { J.toast(traduzir(e.message)); }
  };

  /* ---- versões anteriores guardadas no servidor (uma por dia) ---- */
  J.acoes.nvversoes = async () => { try { const l = await pedir('/rest/v1/cofres_versoes?select=id,dia,salvo_em&order=dia.desc&limit=30', { token: await token() }); J.ui.modal = { nome: 'versoes', l }; } catch (e) { J.toast(traduzir(e.message)); return false; } };
  J.modais.versoes = (md) => J.janela('Versões anteriores', md.l.length ? `<p class="muted sm">O servidor guarda uma cópia por dia, das últimas 30 em que houve mudança.</p><ul class="bills">${md.l.map((v) => `<li><div><b>${J.dataLonga(v.dia)}</b><small>como estava antes das mudanças desse dia</small></div>${J.btn('Restaurar', 'nvrestaura', { cls: 'sm ghost', attrs: `data-id="${v.id}"` })}</li>`).join('')}</ul>` : J.vazioBox('Ainda não há versões anteriores. A primeira aparece no dia seguinte à primeira mudança.', '', 'clock'));
  J.acoes.nvrestaura = async (b, id) => {
    if (!await J.confirmar('Voltar para esta versão?', 'Os dados atuais serão substituídos neste aparelho e na conta. Dá para desfazer logo depois.', 'Restaurar', true)) return false;
    try { const l = await pedir(`/rest/v1/cofres_versoes?select=dados&id=eq.${id}`, { token: await token() }); if (!l[0]) throw new Error('Versão não encontrada.'); const snap = J.foto(); J.dados = J.normalizar(l[0].dados); J.registrar('restaurou', '', { desc: 'Versão anterior da nuvem' }); J.ui.modal = null; J.mudou('Versão restaurada.', snap); } catch (e) { J.toast(traduzir(e.message)); } return false;
  };

  /* ---- esqueci a senha: o link do e-mail volta para o app com um token no "#" ---- */
  J.modais.recuperar = () => J.janela('Recuperar a senha', `<form class="form" data-form="recuperar" novalidate><p class="muted full">Enviamos um link para o seu e-mail. Abra o link neste mesmo aparelho para criar outra senha.</p>${J.campo('E-mail', '<input name="email" type="email" required autocomplete="email" inputmode="email">', 'full')}<div class="m-act">${J.btn('Cancelar', 'fechar', { cls: 'ghost' })}<button class="btn" type="submit">Enviar link</button></div></form>`);
  J.modais.novasenha = () => J.janela('Criar nova senha', `<form class="form" data-form="novasenha" novalidate>${J.campo('Nova senha', '<input name="senha" type="password" required minlength="8" autocomplete="new-password"><small>Pelo menos 8 caracteres.</small>', 'full')}<div class="m-act"><button class="btn" type="submit">Salvar senha</button></div></form>`);
  J.acoes.esqueci = () => { J.ui.modal = { nome: 'recuperar' }; };
  J.envios.recuperar = async (g, fd, f) => { const e = g('email'); if (!/^\S+@\S+\.\S+$/.test(e)) { J.erroForm(f, { email: 'Confira o e-mail.' }); return false; } try { await pedir('/auth/v1/recover?redirect_to=' + encodeURIComponent(location.origin + location.pathname), { method: 'POST', body: { email: e } }); J.ui.modal = null; J.toast('Se esse e-mail tiver conta, o link chega em alguns minutos.'); } catch (er) { J.toast(traduzir(er.message)); return false; } };
  let tokenSenha = null;
  J.envios.novasenha = async (g, fd, f) => { if (g('senha').length < 8) { J.erroForm(f, { senha: 'Use pelo menos 8 caracteres.' }); return false; } try { const d = await pedir('/auth/v1/user', { method: 'PUT', token: tokenSenha.a, body: { password: g('senha') } }); guardarSessao({ access_token: tokenSenha.a, refresh_token: tokenSenha.r, user: d }, d.email); tokenSenha = null; J.ui.modal = null; J.toast('Senha alterada.'); await NV.sincronizar(true); } catch (e) { J.toast(traduzir(e.message)); return false; } };

  /* ---- tela de Configurações ---- */
  NV.painel = () => {
    const erro = NV.status ? `<p class="sm v-out" role="alert">${J.esc(NV.status)}</p>` : '';
    if (!NV.logado()) {
      return `<p class="muted">Entre para ter backup automático, abrir em qualquer aparelho e receber avisos às 10h mesmo com o Jarvis fechado.</p>
        <form class="form" data-form="login" autocomplete="on" novalidate>
          ${J.campo('E-mail', '<input name="email" type="email" required autocomplete="email" inputmode="email" autocapitalize="off">', 'full')}
          ${J.campo('Senha', '<input name="senha" type="password" required minlength="8" autocomplete="current-password"><small>Pelo menos 8 caracteres.</small>', 'full')}
          <div class="m-act"><button class="btn ghost" type="submit" name="acao" value="criar"${NV.ocupado ? ' disabled' : ''}>Criar conta</button><button class="btn" type="submit" name="acao" value="entrar"${NV.ocupado ? ' disabled' : ''}>${NV.ocupado ? 'Aguarde…' : 'Entrar'}</button></div>
        </form><button type="button" class="link" data-act="esqueci">Esqueci a senha</button>${erro}`;
    }
    const q = NV.ultimaSinc();
    return `<p class="muted">${J.pill('Conectado', 'ok')} ${J.esc(NV.email())}</p>
      <p class="muted sm">${q ? `Última sincronização: ${new Date(q).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.` : 'Ainda não sincronizado.'} ${sinc().sujo ? 'Há mudanças esperando envio.' : q ? 'Tudo salvo na nuvem.' : ''}</p>${erro}
      <div class="w-steps">${J.btn('Sincronizar agora', 'nvsinc', { cls: 'sm ghost', ic: 'upload' })}${J.btn('Versões anteriores', 'nvversoes', { cls: 'sm ghost', ic: 'clock' })}${J.btn('Sair', 'nvsair', { cls: 'sm ghost' })}</div>`;
  };
  J.acoes.nvsinc = async () => { await NV.sincronizar(false); J.toast(NV.status || 'Sincronizado.'); };
  J.acoes.nvsair = () => { NV.sair(); return false; };
  J.envios.login = (g, fd, f, bt) => {
    const e = {}, criar = !!bt && bt.value === 'criar', s = String(fd.get('senha') || ''); if (!/^\S+@\S+\.\S+$/.test(g('email'))) e.email = 'Confira o e-mail.'; if (criar && s.length < 8) e.senha = 'Use pelo menos 8 caracteres.'; else if (!s) e.senha = 'Digite a senha.';
    if (J.erroForm(f, e)) return false; NV.entrar(g('email').toLowerCase(), s, criar); return false;
  };

  /* ao abrir, ao voltar para o app e quando a internet volta */
  NV.iniciar = () => {
    const h = new URLSearchParams((location.hash || '').slice(1));
    if (h.get('type') === 'recovery' && h.get('access_token')) { tokenSenha = { a: h.get('access_token'), r: h.get('refresh_token') || '' }; history.replaceState(null, '', location.pathname + location.search); J.ui.modal = { nome: 'novasenha' }; J.render(); }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') NV.sincronizar(false); });
    window.addEventListener('online', () => NV.sincronizar(false));
    if (!NV.logado()) return;
    J.ia.verificar();
    NV.sincronizar(false).then(() => { if (J.notif && J.notif.permissao() === 'granted' && !ler(K_PUSH)) NV.ativarPush(); });
  };
})(window.J);
