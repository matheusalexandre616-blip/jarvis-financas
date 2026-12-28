/* Jarvis Finanças · renderização e eventos */
'use strict';
(function (J) {
  const u = J.ui, $ = (s) => document.querySelector(s);
  const reduzir = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Painéis de edição (informar recebido, editar fixo, aporte em meta) */
  const modalNovo = J.modal;
  J.modal = () => {
    const md = u.modal; if (!md) return '';
    if (md.rapido) return J.painelRapido();
    if (md.conquista) { const g = J.porId(J.dados.metas, md.conquista); return g ? J.painelConquista(g) : ''; }
    if (!md.edit) return modalNovo();
    const D = J.dados; let titulo = '', campos = '';
    if (md.edit === 'receber') {
      const alvo = md.fixa ? J.porId(D.fixas, md.id) : J.porId(D.receitas, md.id); if (!alvo) return '';
      const atual = md.fixa ? (J.doMes(u.mes).rec.find((r) => r.fid === md.id) || {}).recebido : (alvo.recebido != null ? alvo.recebido : alvo.valor);
      titulo = 'Quanto entrou?';
      campos = `<p class="muted full">${J.esc(alvo.desc)} · previsto ${J.fmt(alvo.valor)} em ${J.nomeMes(u.mes).toLowerCase()}</p>` + J.campo('Valor recebido (R$)', J.money('valor', String(atual || 0).replace('.', ','), true), 'full');
    } else if (md.edit === 'editfix') {
      const f = J.porId(D.fixas, md.id); if (!f) return '';
      titulo = f.kind === 'rec' ? 'Editar receita fixa' : 'Editar gasto fixo';
      campos = J.campo('Descrição', `<input name="desc" required value="${J.esc(f.desc)}">`, 'full') + J.campo('Valor mensal (R$)', J.money('valor', String(f.valor).replace('.', ','), true)) +
        J.campo('Dia do vencimento', `<input name="dia" type="number" min="1" max="31" value="${f.dia}">`) + J.campo('Conta ou cartão', J.selConta('pag', f.pag)) +
        (f.kind === 'desp' ? J.campo('Categoria', `<select name="cat">${J.opts(J.CATS, f.cat)}</select>`) : '') + '<p class="muted sm full">A mudança vale para todos os meses deste gasto.</p>';
    } else if (md.edit === 'divida') {
      const a = J.porId(D.atrasadas, md.id); if (!a) return '';
      titulo = 'Juros e mínimo';
      campos = `<p class="muted full">${J.esc(a.desc)} · ${J.fmt(a.valor + a.juros)}</p>` + J.campo('Juros ao mês (%)', `<input name="taxa" inputmode="decimal" value="${a.taxa ? String(a.taxa).replace('.', ',') : ''}" placeholder="Ex.: 12,5">`) + J.campo('Pagamento mínimo (R$)', J.money('minimo', a.minimo ? String(a.minimo).replace('.', ',') : ''));
    } else if (md.edit === 'meta') {
      const g = J.porId(D.metas, md.id); if (!g) return '';
      titulo = 'Editar meta';
      campos = J.campo('Nome da meta', `<input name="nome" required value="${J.esc(g.nome)}">`, 'full') + J.campo('Valor alvo (R$)', J.money('alvo', String(g.alvo).replace('.', ','), true)) + J.campo('Prazo', `<input name="prazo" type="month" value="${g.prazo || ''}">`);
    } else if (md.edit === 'aporte') {
      const g = J.porId(D.metas, md.id); if (!g) return '';
      titulo = 'Registrar aporte';
      campos = `<p class="muted full">${J.esc(g.nome)} · ${J.fmt(g.guardado)} de ${J.fmt(g.alvo)}</p>` + J.campo('Valor guardado agora (R$)', J.money('valor', null, true).replace('inputmode="numeric"', 'inputmode="decimal"'), 'full') + '<p class="muted sm full">Para tirar dinheiro da meta, digite um sinal de menos antes do valor.</p>';
    }
    return `<div class="scrim show" data-act="fechar"></div><div class="modal" role="dialog" aria-modal="true" aria-labelledby="m-t"><header><h2 id="m-t">${titulo}</h2><button class="icon-btn sm" data-act="fechar" aria-label="Fechar">${J.svg('x', 18)}</button></header>
      <form class="form" data-form="edit" autocomplete="off">${campos}<div class="m-act"><button type="button" class="btn ghost" data-act="fechar">Cancelar</button><button class="btn" type="submit">Salvar</button></div></form></div>`;
  };

  /* Animação dos números principais */
  const contar = () => {
    if (reduzir() || J.dados.config.ocultar) return;
    document.querySelectorAll('#conteudo .hero-v, #conteudo .hero-grid b, #conteudo .kpi-v').forEach((el) => {
      const texto = el.textContent, ini = performance.now(), dur = 800;
      if (!/^-?R\$\s?[\d.]+,\d{2}$/.test(texto)) return;
      const alvo = J.parse(texto);
      const passo = (t) => { const p = Math.min(1, Math.max(0, (t - ini) / dur)), e = 1 - Math.pow(1 - p, 3); el.textContent = p < 1 ? J.fmt(alvo * e) : texto; if (p < 1) requestAnimationFrame(passo); };
      requestAnimationFrame(passo);
    });
  };

  let ultimoModal = null;
  J.render = () => {
    J.aplicarTema();
    const view = J.views[u.tab] || J.views.visao;
    const y = window.scrollY;
    $('#app').innerHTML = J.shell(view());
    if (u.animar) { contar(); u.animar = false; } else window.scrollTo(0, y);
    const box = $('#msgs'); if (box) box.scrollTop = box.scrollHeight;
    const conf = $('.bub.conf'); if (conf && conf.scrollIntoView) conf.scrollIntoView({ block: 'center', behavior: reduzir() ? 'auto' : 'smooth' });
    /* a animação de abrir só vale na primeira vez, não a cada atualização da tela */
    const md = $('.modal'); if (md && u.modal === ultimoModal) { md.classList.add('parado'); const sc = $('.scrim'); if (sc) sc.classList.add('parado'); }
    ultimoModal = u.modal;
    if (u.modal) { const f = $('.modal input:not([type=checkbox]), .modal select'); if (f && window.matchMedia('(min-width: 761px)').matches) f.focus(); }
  };
  const ir = (tab) => { u.tab = tab; u.sheet = false; u.notif = false; u.animar = true; J.render(); window.scrollTo(0, 0); };
  const fecharModal = () => { if (u.modal && u.modal.rapido) { J.vozAbortar(); u.pendente = null; } u.modal = null; };
  /* Confere a meta depois de uma mudança; se acabou de ser batida, comemora */
  const metaMudou = (g, antes, msg) => {
    const festa = J.conferirMeta(g, antes);
    u.modal = festa ? { conquista: g.id } : null;
    mudou(festa ? '' : msg); if (festa) { const t = $('#toast'); if (t) t.classList.remove('show'); J.confete(); }
  };
  const mudou = (msg) => { J.salvar(); J.render(); if (msg) J.toast(msg); };

  /* ---- cliques ---- */
  document.addEventListener('click', (e) => {
    if (u.notif && !e.target.closest('.notif-w')) { u.notif = false; if (!e.target.closest('[data-act]')) { J.render(); return; } }
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.getAttribute('data-act'), id = Number(b.getAttribute('data-id')), D = J.dados;
    switch (a) {
      case 'tab': ir(b.getAttribute('data-tab')); return;
      case 'mesd': u.mes = J.addMeses(u.mes, +b.getAttribute('data-d')); u.filtro.pag = 1; u.calDia = 0; u.animar = true; break;
      case 'ano': u.mes = J.addMeses(u.mes, 12 * +b.getAttribute('data-d')); break;
      case 'mes': u.mes = b.getAttribute('data-m'); ir('visao'); return;
      case 'notif': u.notif = !u.notif; break;
      case 'sheet': u.sheet = !u.sheet; break;
      case 'ocultar': D.config.ocultar = !D.config.ocultar; J.salvar(); break;
      case 'tema': D.config.tema = b.getAttribute('data-v'); J.salvar(); break;
      case 'novo': fecharModal(); u.modal = { tipo: b.getAttribute('data-tipo') || 'despesa' }; u.sheet = false; break;
      case 'mtipo': u.modal = { tipo: b.getAttribute('data-tipo') }; break;
      case 'fechar': fecharModal(); break;
      case 'rapido': u.modal = { rapido: true }; u.pendente = null; u.vozErro = ''; u.sheet = false; break;
      case 'evol': u.evol = b.getAttribute('data-v'); break;
      case 'caltudo': u.calTudo = b.getAttribute('data-v') === '1'; break;
      case 'caldia': { const d = +b.getAttribute('data-d'); u.calDia = u.calDia === d ? 0 : d; break; }
      case 'editmeta': u.modal = { edit: 'meta', id }; break;
      case 'recfixo': {
        const r = J.detectarRecorrentes().find((x) => x.chave === b.getAttribute('data-chave')); if (!r) return;
        const f = J.tornarFixo(r); mudou(`${r.desc} agora é gasto fixo, a partir de ${J.nomeMes(f.inicio).toLowerCase()}.`); return;
      }
      case 'recignora': D.config.recIgnorar.push(b.getAttribute('data-chave')); mudou('Certo, não vou mais sugerir este gasto.'); return;
      case 'recreset': D.config.recIgnorar = []; mudou(); return;
      case 'receber': u.modal = { edit: 'receber', id, fixa: b.getAttribute('data-fixa') === '1' }; break;
      case 'editfix': u.modal = { edit: 'editfix', id }; break;
      case 'aporte': u.modal = { edit: 'aporte', id }; break;
      case 'editdiv': u.modal = { edit: 'divida', id }; break;
      case 'resmeses': D.config.reservaMeses = +b.getAttribute('data-v'); J.salvar(); break;
      case 'rescriar': { const r = J.reserva(); if (r.meta) { const antes = r.meta.guardado; r.meta.alvo = r.alvo; J.conferirMeta(r.meta, antes); mudou('Alvo da reserva atualizado.'); } else { D.metas.push({ id: J.novoId(), nome: 'Reserva de emergência', alvo: r.alvo, guardado: 0, prazo: '' }); mudou('Meta da reserva criada.'); } return; }
      case 'pago': {
        const kind = b.getAttribute('data-kind'), m = b.getAttribute('data-m') || u.mes;
        if (kind === 'var') { const d = J.porId(D.despesas, id); if (d) d.pago = d.pago === false; }
        else if (kind === 'atr') { const d = J.porId(D.atrasadas, id); if (d) d.pago = !d.pago; }
        else { const ch = kind === 'parc' ? 'p' + id : id, l = D.pagos[m] = D.pagos[m] || [], p = l.indexOf(ch); if (p >= 0) l.splice(p, 1); else l.push(ch); }
        mudou(); return;
      }
      case 'pagarfat': {
        const c = J.porId(D.cartoes, id); if (!c) return;
        J.fatura(c, u.mes).itens.forEach((d) => {
          if (d.origem === 'despesa') J.porId(D.despesas, d.id).pago = true;
          else { const ch = d.origem === 'parcela' ? 'p' + d.pid : d.fid, l = D.pagos[u.mes] = D.pagos[u.mes] || []; if (l.indexOf(ch) < 0) l.push(ch); }
        });
        mudou(`Fatura do ${c.nome} marcada como paga.`); return;
      }
      case 'endfix': {
        const f = J.porId(D.fixas, id); if (!f) return;
        if (!confirm(`Encerrar "${f.desc}" a partir de ${J.nomeMes(u.mes)}? Os meses anteriores continuam no histórico.`)) return;
        if (f.inicio >= u.mes) D.fixas = D.fixas.filter((x) => x.id !== id); else f.fim = J.addMeses(u.mes, -1);
        mudou('Encerrado.'); return;
      }
      case 'del': {
        const k = b.getAttribute('data-k'), x = J.porId(D[k] || [], id); if (!x) return;
        const extra = k === 'parcelas' ? ' e todas as parcelas dela' : k === 'contas' ? ' (os lançamentos continuam)' : k === 'cartoes' ? ' (as compras continuam lançadas)' : '';
        if (!confirm(`Excluir "${x.desc || x.nome}"${extra}?`)) return;
        D[k] = D[k].filter((y) => y.id !== id); mudou('Excluído.'); return;
      }
      case 'cat': u.filtro = { q: '', tipo: '', cat: b.getAttribute('data-cat'), conta: '', status: '', pag: 1 }; ir('lancamentos'); return;
      case 'pag': u.filtro.pag += +b.getAttribute('data-d'); { const t = $('#tabela-lanc'); if (t) { t.innerHTML = J.tabelaLanc(); return; } } break;
      case 'limpar': u.filtro = { q: '', tipo: '', cat: '', conta: '', status: '', pag: 1 }; break;
      case 'ask': J.conversar(b.getAttribute('data-q')); if (u.tab !== 'jarvis') { ir('jarvis'); return; } break;
      case 'voz': J.vozOuvir(); return;
      case 'vozok': J.vozConfirmar(); if (u.modal && u.modal.rapido) { u.modal = null; J.render(); J.toast(u.chat[u.chat.length - 1].txt); return; } break;
      case 'vozcancel': J.vozCancelar(); break;
      case 'vozcorrigir': { const p = u.pendente; u.pendente = null; J.render(); const i = J.campoVoz(); if (i && p) { i.value = p.fala; i.focus(); } return; }
      case 'csv': J.baixarCSV(); return;
      case 'xlsx': J.baixarXLSX(); return;
      case 'pdf': J.baixarPDF(); return;
      /* só conta como feito se o arquivo foi mesmo salvo (no iPhone dá para cancelar a folha de compartilhar) */
      case 'backup': J.baixar(`jarvis-backup-${J.HOJE}.json`, J.exportar(), 'application/json').then((ok) => { if (!ok) return; J.dados.config.ultimoBackup = J.HOJE; J.salvar(); J.render(); J.toast('Backup exportado.'); }); return;
      case 'fluxodias': u.fluxoDias = +b.getAttribute('data-d'); break;
      case 'nvsinc': J.nuvem.sincronizar(false).then(() => J.toast(J.nuvem.status || 'Sincronizado.')); return;
      case 'nvsair': J.nuvem.sair(); return;
      case 'nvteste': J.nuvem.testarServidor(); return;
      case 'notifon': J.notif.ativar(); return;
      case 'notifoff': J.notif.desativar(); return;
      case 'notiftest': J.notif.testar(); return;
      case 'notifopt': { const c = J.notif.cfg(), k = b.getAttribute('data-k'); c[k] = !c[k]; J.salvar(); break; }
      case 'importar': { const f = $('#arquivo'); if (f) f.click(); return; }
      case 'zerar':
        if (!confirm(J.nuvem.logado() ? 'Apagar TODOS os dados? Você está conectado: eles serão apagados também na sua conta na nuvem. Exporte um backup antes se quiser guardar.' : 'Apagar TODOS os dados deste navegador? Exporte um backup antes se quiser guardar.')) return;
        J.dados = J.vazio(); u.mes = J.MES_ATUAL; u.chat = []; J.salvar(); ir('visao'); J.toast('Tudo apagado.'); return;
      case 'restaurar': {
        if (!confirm('Voltar aos dados salvos antes da atualização para a versão 4? Os dados atuais serão substituídos.')) return;
        try { J.dados = J.lerBackup(localStorage.getItem('jarvis-financas-copia-antes-v4')); J.salvar(); ir('visao'); J.toast('Cópia restaurada.'); } catch (er) { J.toast('Não encontrei a cópia.'); }
        return;
      }
      default: return;
    }
    J.render();
  });

  /* ---- formulários ---- */
  const mesOk = (v) => (/^\d{4}-\d{2}$/.test(String(v)) ? String(v) : u.mes);
  const dataOk = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : J.dataPadrao(u.mes));
  const dia = (v, pad) => Math.min(31, Math.max(1, parseInt(v, 10) || pad));

  document.addEventListener('submit', (e) => {
    const f = e.target, tipo = f.getAttribute('data-form'); if (!tipo) return;
    e.preventDefault();
    const fd = new FormData(f), g = (n) => String(fd.get(n) == null ? '' : fd.get(n)).trim(), D = J.dados;
    if (tipo === 'sim' || tipo === 'simdiv') return;
    if (tipo === 'rapido') { J.conversar(g('q')); if (g('q') && !u.pendente) { u.modal = null; ir('jarvis'); return; } J.render(); return; }
    if (tipo === 'chat' || tipo === 'ask') { J.conversar(g('q')); if (tipo === 'ask') { ir('jarvis'); return; } J.render(); const i = $('.chat input'); if (i && window.matchMedia('(min-width: 761px)').matches) i.focus(); return; }
    if (tipo === 'novo') {
      const t = f.getAttribute('data-tipo'), desc = g('desc'), valor = J.parse(g('valor')), pag = g('pag');
      if (!desc || valor <= 0) { J.toast('Preencha a descrição e um valor maior que zero.'); return; }
      let mesL = u.mes, msg = '', orc = '';
      if (t === 'despesa') {
        const data = dataOk(g('data')); mesL = data.slice(0, 7);
        if (fd.get('fixa')) {
          const nf = { id: J.novoId(), kind: 'desp', desc, cat: g('cat'), valor, dia: +data.slice(8, 10), inicio: mesL, fim: null, pag };
          orc = J.comAvisoOrc(nf.cat, mesL, () => D.fixas.push(nf)); if (fd.get('pago')) (D.pagos[mesL] = D.pagos[mesL] || []).push(nf.id);
          msg = `Despesa fixa criada: aparece todo mês a partir de ${J.nomeMes(mesL).toLowerCase()}.`;
        } else { orc = J.comAvisoOrc(g('cat'), mesL, () => D.despesas.push({ id: J.novoId(), desc, cat: g('cat'), valor, data, pag, pago: !!fd.get('pago') })); msg = 'Despesa lançada.'; }
      } else if (t === 'receita') {
        const data = dataOk(g('data')), rt = g('recebido'), recebido = rt === '' ? valor : J.parse(rt); mesL = data.slice(0, 7);
        if (fd.get('fixa')) {
          const nf = { id: J.novoId(), kind: 'rec', desc, tipo: g('tipo'), valor, dia: +data.slice(8, 10), inicio: mesL, fim: null, pag };
          D.fixas.push(nf); (D.recebidos[mesL] = D.recebidos[mesL] || {})[nf.id] = recebido;
          msg = `Receita fixa criada: entra todo mês a partir de ${J.nomeMes(mesL).toLowerCase()}.`;
        } else { D.receitas.push({ id: J.novoId(), desc, tipo: g('tipo'), valor, recebido, data, pag }); msg = 'Receita lançada.'; }
      } else {
        const n = Math.min(72, Math.max(1, parseInt(g('n'), 10) || 1)), ini = mesOk(g('inicio')); mesL = ini;
        orc = J.comAvisoOrc(g('cat'), ini, () => D.parcelas.push({ id: J.novoId(), desc, total: valor, n, inicio: ini, pag, cat: g('cat') }));
        msg = `Compra lançada: ${n}x de ${J.fmt(J.r2(valor / n))}, de ${J.nomeMes(ini).toLowerCase()} a ${J.nomeMes(J.addMeses(ini, n - 1)).toLowerCase()}.`;
      }
      msg += orc;
      if (mesL !== u.mes) { u.mes = mesL; msg += ` Mostrando ${J.nomeMes(mesL).toLowerCase()}.`; }
      u.modal = null; mudou(msg); return;
    }
    if (tipo === 'edit') {
      const md = u.modal, v = J.parse(g('valor'));
      if (md.edit === 'receber') {
        if (md.fixa) (D.recebidos[u.mes] = D.recebidos[u.mes] || {})[md.id] = Math.max(0, v);
        else { const r = J.porId(D.receitas, md.id); if (r) r.recebido = Math.max(0, v); }
      } else if (md.edit === 'editfix') {
        const fx = J.porId(D.fixas, md.id); if (!fx) return;
        if (v <= 0 || !g('desc')) { J.toast('Informe a descrição e um valor maior que zero.'); return; }
        fx.desc = g('desc'); fx.valor = v; fx.dia = dia(g('dia'), fx.dia); fx.pag = g('pag'); if (fx.kind === 'desp') fx.cat = g('cat');
      } else if (md.edit === 'divida') {
        const a = J.porId(D.atrasadas, md.id); if (a) { a.taxa = Math.max(0, J.parse(g('taxa'))); a.minimo = Math.max(0, J.parse(g('minimo'))); }
      } else if (md.edit === 'aporte') {
        const m = J.porId(D.metas, md.id); if (!m) return;
        const antes = m.guardado; m.guardado = J.r2(Math.max(0, m.guardado + v)); metaMudou(m, antes, 'Salvo.'); return;
      } else if (md.edit === 'meta') {
        const m = J.porId(D.metas, md.id), alvo = J.parse(g('alvo')); if (!m) return;
        if (!g('nome') || alvo <= 0) { J.toast('Dê um nome e um valor alvo.'); return; }
        m.nome = g('nome'); m.alvo = alvo; m.prazo = g('prazo') ? mesOk(g('prazo')) : ''; J.conferirMeta(m, m.guardado);
      }
      u.modal = null; mudou('Salvo.'); return;
    }
    if (tipo === 'conta') {
      const nome = g('nome'); if (!nome) return;
      if (D.contas.some((c) => c.nome.toLowerCase() === nome.toLowerCase())) { J.toast('Já existe uma conta com esse nome.'); return; }
      D.contas.push({ id: J.novoId(), nome, saldoInicial: J.parse(g('saldoInicial')), desde: mesOk(g('desde')) }); mudou('Conta cadastrada.'); return;
    }
    if (tipo === 'cartao') {
      const nome = g('nome'); if (!nome) return;
      if (D.cartoes.some((c) => c.nome.toLowerCase() === nome.toLowerCase())) { J.toast('Já existe um cartão com esse nome.'); return; }
      D.cartoes.push({ id: J.novoId(), nome, limite: J.parse(g('limite')), fechamento: dia(g('fechamento'), 3), vencimento: dia(g('vencimento'), 10) }); mudou('Cartão cadastrado.'); return;
    }
    if (tipo === 'divida') {
      const desc = g('desc'), valor = J.parse(g('valor')); if (!desc || valor <= 0) { J.toast('Preencha a descrição e o valor.'); return; }
      D.atrasadas.push({ id: J.novoId(), desc, venc: g('venc'), valor, juros: J.parse(g('juros')), taxa: J.parse(g('taxa')), minimo: J.parse(g('minimo')), pago: false }); mudou('Dívida registrada.'); return;
    }
    if (tipo === 'meta') {
      const nome = g('nome'), alvo = J.parse(g('alvo')); if (!nome || alvo <= 0) { J.toast('Dê um nome e um valor alvo.'); return; }
      const nm = { id: J.novoId(), nome, alvo, guardado: J.parse(g('guardado')), prazo: g('prazo') ? mesOk(g('prazo')) : '' };
      D.metas.push(nm); J.conferirMeta(nm, nm.guardado); mudou('Meta criada.'); return;
    }
    if (tipo === 'orc') {
      J.CATS.forEach((c) => { const v = J.parse(g('orc_' + c.id)); if (v > 0) D.config.orc[c.id] = v; else delete D.config.orc[c.id]; });
      mudou('Orçamento salvo.'); return;
    }
    if (tipo === 'login') { const acao = e.submitter && e.submitter.value; J.nuvem.entrar(g('email').toLowerCase(), String(fd.get('senha') || ''), acao === 'criar'); return; }
    if (tipo === 'perfil') { D.config.nome = g('nome'); mudou('Perfil salvo.'); }
  });

  /* ---- digitação e seletores ---- */
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el.hasAttribute && el.hasAttribute('data-money')) { el.value = J.mascara(el.value); try { el.setSelectionRange(el.value.length, el.value.length); } catch (er) { /* ignora */ } }
    if (el.getAttribute('data-input') === 'q') { u.filtro.q = el.value; u.filtro.pag = 1; const t = $('#tabela-lanc'); if (t) t.innerHTML = J.tabelaLanc(); return; }
    if (el.form && el.form.getAttribute('data-form') === 'simdiv') { J.ui.divPgto = el.value; const r = $('#simdiv-r'); if (r) r.innerHTML = J.simDividasResultado(); return; }
    if (el.form && el.form.getAttribute('data-form') === 'sim') { const fd = new FormData(el.form); u.sim = { aporte: fd.get('aporte'), anos: fd.get('anos'), perfil: fd.get('perfil') }; const r = $('#sim-r'); if (r) r.innerHTML = J.simResultado(); }
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.id === 'arquivo') {
      const arq = el.files[0]; el.value = ''; if (!arq) return;
      const leitor = new FileReader();
      leitor.onload = () => {
        try {
          const d = J.lerBackup(leitor.result);
          if (!confirm(`Substituir os dados deste navegador pelos do arquivo "${arq.name}"?`)) return;
          J.dados = d; J.salvar(); ir('visao'); J.toast('Backup importado.');
        } catch (er) { J.toast('Não consegui ler esse arquivo. Use um backup do Jarvis (.json).'); }
      };
      leitor.readAsText(arq); return;
    }
    if (el.getAttribute('data-notif') === 'dias') { J.notif.cfg().dias = +el.value; J.salvar(); return; }
    const pk = el.getAttribute('data-pend'); if (pk && u.pendente) { u.pendente[pk] = pk === 'data' ? (/^\d{4}-\d{2}-\d{2}$/.test(el.value) ? el.value : null) : el.value; if (pk === 'pag') J.render(); return; }
    const k = el.getAttribute('data-filtro'); if (k) { u.filtro[k] = el.value; u.filtro.pag = 1; J.render(); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (u.modal || u.sheet || u.notif) { fecharModal(); u.sheet = false; u.notif = false; J.render(); }
  });

  /* Link de importação: os dados vêm no "#importar=..." da URL. O trecho depois do # não é enviado ao servidor. */
  const importarDoLink = () => {
    const h = location.hash || '';
    if (h.indexOf('#importar=') !== 0) return;
    history.replaceState(null, '', location.pathname + location.search);
    try {
      let b64 = h.slice(10).replace(/-/g, '+').replace(/_/g, '/'); while (b64.length % 4) b64 += '=';
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const d = J.lerBackup(new TextDecoder('utf-8').decode(bytes));
      const D = J.dados, tem = D.receitas.length + D.despesas.length + D.fixas.length + D.parcelas.length + D.atrasadas.length > 0;
      if (!confirm(tem ? 'Importar os dados deste link? Os dados que estão neste navegador serão substituídos.' : 'Importar os dados deste link para o Jarvis?')) return;
      J.dados = d; J.salvar(); u.tab = 'visao'; u.mes = J.MES_ATUAL; u.animar = true;
      setTimeout(() => J.toast('Dados importados com sucesso.'), 300);
    } catch (er) { setTimeout(() => J.toast('Não consegui ler os dados deste link.'), 300); }
  };
  importarDoLink();
  J.notif.lerHash();
  J.render();
  J.notif.iniciar();
  J.nuvem.iniciar();
})(window.J);
