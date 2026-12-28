/* Jarvis Finance · conversa com a IA (Claude, da Anthropic) pela função "jarvis-ia" do servidor.
   A chave da API fica só no servidor. Os lançamentos ficam aqui: a IA pede uma ferramenta, o app calcula e devolve apenas aquele resultado.
   Sem login, sem consentimento ou sem a chave no servidor, o assistente continua com as regras locais. */
'use strict';
(function (J) {
  const K = 'jarvis-ia-status', IA = J.ia = { ocupada: false }, MAX_VOLTAS = 8;
  let msgs = [], vez = 0;
  const ler = () => { try { return JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (e) { return {}; } };
  const cfg = () => J.dados.config.ia;

  /* 'ligada' | 'sem-login' | 'sem-permissao' | 'sem-servidor' (falta a função ou a chave) | 'nao-autorizada' | 'sem-internet' */
  IA.estado = () => (!J.nuvem.logado() ? 'sem-login' : ler().ok === false ? ler().motivo || 'sem-servidor' : !cfg().permitido ? 'sem-permissao' : navigator.onLine === false ? 'sem-internet' : ler().ok ? 'ligada' : 'verificando');
  IA.ligada = () => IA.estado() === 'ligada';
  IA.verificar = async (forcar) => {
    if (!J.nuvem.logado()) return; const s = ler(); if (!forcar && s.em && Date.now() - s.em < 36e5) return;
    let r; try { const d = await J.nuvem.funcao('jarvis-ia', { acao: 'status' }); r = { ok: !!d.ok, motivo: d.motivo || '', modelo: d.modelo || '', restante: d.restante }; }
    catch (e) { if (!e.status) return; r = { ok: false, motivo: e.status === 403 ? 'nao-autorizada' : 'sem-servidor' }; }
    try { localStorage.setItem(K, JSON.stringify(Object.assign(r, { em: Date.now() }))); } catch (e) { /* sem espaço */ }
    if (['jarvis', 'config'].indexOf(J.ui.tab) >= 0 && !J.ui.modal) J.render();
  };
  IA.limpar = () => { msgs = []; vez++; IA.ocupada = false; };
  IA.contexto = () => `[contexto do app: hoje é ${J.HOJE}, ${J.DIAS_SEMANA[new Date(J.HOJE + 'T12:00').getDay()]}; mês aberto na tela: ${J.ui.mes}; contas: ${J.nomesContas().join(', ')}; categorias: ${J.catsAtivas().map((c) => c.nome).join(', ')}]`;

  const ERRO = { limite: 'Você chegou ao limite de perguntas de hoje na IA. Amanhã libera de novo; enquanto isso, respondo com as regras do próprio app.', 'nao-autorizada': 'Sua conta não está liberada para usar a IA.', 'sem-servidor': 'A IA ainda não está ativada no servidor.' };
  /* Pergunta e devolve { txt, blocos } ou lança erro (quem chama usa as regras locais) */
  IA.perguntar = async (texto) => {
    const eu = vez, blocos = []; let txt = '';
    /* o histórico só cresce: a API confere se nada foi mudado. Conversa muito longa recomeça */
    if (msgs.length > 60 || JSON.stringify(msgs).length > 220000) msgs = [];
    const inicio = msgs.length; msgs.push({ role: 'user', content: `${IA.contexto()}\n${texto}` });
    try {
      for (let v = 0; v < MAX_VOLTAS; v++) {
        const r = await J.nuvem.funcao('jarvis-ia', { mensagens: msgs, nova: v === 0 }); if (eu !== vez) return null;
        if (r.erro) throw Object.assign(new Error(ERRO[r.erro] || r.mensagem || 'A IA não respondeu.'), { motivo: r.erro });
        const parte = r.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n').trim(); if (parte) txt = (txt ? txt + '\n' : '') + parte;
        if (r.stop_reason === 'refusal') { msgs.length = inicio; return { txt: 'Não posso ajudar com esse pedido. Posso analisar seus lançamentos, vencimentos, metas e simulações.', blocos: [] }; }
        msgs.push({ role: 'assistant', content: r.content });
        const usos = r.content.filter((c) => c.type === 'tool_use');
        if (r.stop_reason !== 'tool_use' || !usos.length) { if (r.stop_reason === 'max_tokens') txt += '\n(resposta cortada pelo tamanho)'; return { txt: txt || 'Pronto.', blocos }; }
        msgs.push({ role: 'user', content: usos.map((c) => {
          const f = Object.prototype.hasOwnProperty.call(J.ferramentas, c.name) ? J.ferramentas[c.name] : null; let o; try { o = f ? f(c.input && typeof c.input === 'object' ? c.input : {}) : { dados: { erro: 'ferramenta desconhecida' } }; } catch (e) { J.erro(e, 'ferramenta ' + c.name); o = { dados: { erro: 'não consegui calcular' }, falhou: true }; }
          if (o.bloco && blocos.length < 6) blocos.push(o.bloco); return { type: 'tool_result', tool_use_id: c.id, content: JSON.stringify(o.dados), is_error: !!(o.falhou || !f) };
        }) });
      }
      msgs.length = inicio; return { txt: txt || 'Essa pergunta ficou longa demais. Tente dividir em partes.', blocos };
    } catch (e) { msgs.length = inicio; if (['nao-autorizada', 'sem-servidor'].indexOf(e.motivo) >= 0 || e.status === 404) IA.verificar(true); throw e; }
  };
})(window.J);
