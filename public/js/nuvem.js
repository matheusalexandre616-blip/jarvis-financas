/* Jarvis Finanças · conta, sincronização com o banco online (Supabase) e avisos pelo servidor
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
    op = op || {};
    const h = Object.assign({ apikey: CHAVE, 'Content-Type': 'application/json' }, op.headers || {});
    if (op.token) h.Authorization = 'Bearer ' + op.token;
    const r = await fetch(URL_BASE + caminho, { method: op.method || 'GET', headers: h, body: op.body ? JSON.stringify(op.body) : undefined });
    const txt = await r.text(); let dados = null; try { dados = txt ? JSON.parse(txt) : null; } catch (e) { dados = txt; }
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

  const traduzir = (m) => {
    const t = String(m || '');
    if (/invalid login|invalid_credentials/i.test(t)) return 'E-mail ou senha incorretos.';
    if (/already registered|already exists/i.test(t)) return 'Esse e-mail já tem conta. Use Entrar.';
    if (/password should be|weak/i.test(t)) return 'A senha precisa ter pelo menos 6 caracteres.';
    if (/not confirmed/i.test(t)) return 'Confirme o e-mail pelo link que chegou na sua caixa de entrada.';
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
      await NV.sincronizar(true);
      if (J.notif && J.notif.permissao() === 'granted') await NV.ativarPush();
    } catch (e) { J.toast(traduzir(e.message)); } finally { NV.ocupado = false; J.render(); }
  };

  NV.sair = async () => {
    if (!confirm('Sair da conta neste aparelho? Seus dados continuam aqui e na nuvem, e os avisos pelo servidor param neste aparelho.')) return;
    try {
      const p = ler(K_PUSH), t = await token();
      if (p && p.endpoint) await pedir('/rest/v1/push_inscricoes?endpoint=eq.' + encodeURIComponent(p.endpoint), { method: 'DELETE', token: t });
      await pedir('/auth/v1/logout', { method: 'POST', token: t });
    } catch (e) { /* sai mesmo assim */ }
    gravar(K_SESSAO, null); gravar(K_PUSH, null); gravar(K_SINC, null); J.render(); J.toast('Você saiu da conta.');
  };

  /* ---- sincronização ---- */
  let aplicando = false, timer = null;
  const temDados = (d) => d && (d.receitas.length + d.despesas.length + d.fixas.length + d.parcelas.length + d.atrasadas.length + d.contas.length + d.cartoes.length + d.metas.length) > 0;
  const aparelho = () => (/iPhone/.test(navigator.userAgent) ? 'iPhone' : /iPad/.test(navigator.userAgent) ? 'iPad' : /Android/.test(navigator.userAgent) ? 'Android' : 'Computador');

  const aplicar = (remoto) => {
    aplicando = true;
    J.dados = J.normalizar(remoto.dados); J.salvar();
    aplicando = false;
    setSinc({ remoto: remoto.atualizado_em, quando: new Date().toISOString(), sujo: false });
  };
  const enviar = async (t) => {
    const agora = new Date().toISOString();
    const r = await pedir('/rest/v1/cofres?on_conflict=user_id', { method: 'POST', token: t, headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: { user_id: NV.sessao().uid, dados: J.dados, atualizado_em: agora, dispositivo: aparelho() } });
    setSinc({ remoto: (r && r[0] && r[0].atualizado_em) || agora, quando: agora, sujo: false });
  };

  NV.sincronizar = async (primeira) => {
    if (!NV.logado() || !navigator.onLine) return;
    try {
      const t = await token();
      const lista = await pedir('/rest/v1/cofres?select=dados,atualizado_em', { token: t });
      const remoto = lista && lista[0], st = sinc();
      if (!remoto) { await enviar(t); }
      else if (primeira || !st.remoto) {
        /* primeiro login neste aparelho */
        if (!temDados(J.dados)) aplicar(remoto);
        else if (JSON.stringify(J.normalizar(JSON.parse(JSON.stringify(remoto.dados)))) === JSON.stringify(J.dados)) setSinc({ remoto: remoto.atualizado_em, quando: new Date().toISOString(), sujo: false });
        else if (confirm(`Já existem dados na sua conta (salvos em ${new Date(remoto.atualizado_em).toLocaleString('pt-BR')}).\n\nOK: usar os dados da conta neste aparelho.\nCancelar: manter os dados deste aparelho e substituir os da conta.`)) aplicar(remoto);
        else await enviar(t);
      } else if (remoto.atualizado_em !== st.remoto) {
        /* mudou em outro aparelho */
        if (!st.sujo) aplicar(remoto);
        else if (confirm(`Seus dados mudaram em outro aparelho (${new Date(remoto.atualizado_em).toLocaleString('pt-BR')}) e também aqui.\n\nOK: ficar com os da conta.\nCancelar: ficar com os deste aparelho.`)) aplicar(remoto);
        else await enviar(t);
      } else if (st.sujo) { await enviar(t); }
      else setSinc({ quando: new Date().toISOString() });
      NV.status = '';
      await NV.agendar(t);
    } catch (e) { NV.status = traduzir(e.message); }
    if (J.ui.tab === 'config') J.render();
  };

  /* cada salvamento local marca "tem mudança" e envia em 2 segundos */
  const salvarLocal = J.salvar;
  J.salvar = () => {
    salvarLocal();
    if (aplicando || !NV.logado()) return;
    setSinc({ sujo: true });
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

  /* ---- tela de Configurações ---- */
  NV.painel = () => {
    if (!NV.logado()) {
      return `<p class="muted">Entre para guardar seus dados na nuvem (backup automático, abre em qualquer aparelho) e receber os avisos às 10h mesmo com o Jarvis fechado.</p>
        <form class="form" data-form="login" autocomplete="on">
          ${J.campo('E-mail', '<input name="email" type="email" required autocomplete="email" inputmode="email" autocapitalize="off">', 'full')}
          ${J.campo('Senha', '<input name="senha" type="password" required minlength="6" autocomplete="current-password">', 'full')}
          <div class="m-act"><button class="btn" type="submit" name="acao" value="entrar"${NV.ocupado ? ' disabled' : ''}>${NV.ocupado ? 'Aguarde…' : 'Entrar'}</button><button class="btn ghost" type="submit" name="acao" value="criar"${NV.ocupado ? ' disabled' : ''}>Criar conta</button></div>
        </form>${NV.status ? `<p class="muted sm v-out">${J.esc(NV.status)}</p>` : ''}`;
    }
    const q = NV.ultimaSinc();
    return `<p class="muted">${J.pill('Conectado', 'ok')} ${J.esc(NV.email())}</p>
      <p class="muted sm">${q ? `Última sincronização: ${new Date(q).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.` : 'Ainda não sincronizado.'} ${sinc().sujo ? 'Há mudanças esperando envio.' : 'Tudo salvo na nuvem.'}</p>
      ${NV.status ? `<p class="muted sm v-out">${J.esc(NV.status)}</p>` : ''}
      <div class="w-steps"><button class="btn ghost" data-act="nvsinc">${J.svg('upload', 18)} Sincronizar agora</button><button class="btn ghost" data-act="nvsair">Sair</button></div>`;
  };

  /* ao abrir, ao voltar para o app e quando a internet volta */
  NV.iniciar = () => {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') NV.sincronizar(false); });
    window.addEventListener('online', () => NV.sincronizar(false));
    if (!NV.logado()) return;
    NV.sincronizar(false).then(() => { if (J.notif && J.notif.permissao() === 'granted' && !ler(K_PUSH)) NV.ativarPush(); });
  };
})(window.J);
