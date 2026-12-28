/* Jarvis Finance · armazenamento local, migração de versão, validação dos dados, histórico e backup */
'use strict';
(function (J) {
  const CHAVE = 'jarvis-financas-v2';
  J.CHAVE_COPIA = 'jarvis-financas-copia-antes-v5';
  J.VERSAO_DADOS = 5;
  const LISTAS = ['receitas', 'despesas', 'fixas', 'parcelas', 'atrasadas', 'contas', 'cartoes', 'metas', 'transferencias'];

  J.vazio = () => ({
    receitas: [], despesas: [], fixas: [], parcelas: [], atrasadas: [], transferencias: [],
    pagos: {}, recebidos: {}, faturas: {},
    contas: [], cartoes: [], metas: [], historico: [],
    config: { nome: '', tema: 'escuro', temaV5: true, ocultar: false, orc: {}, recIgnorar: [], ultimoBackup: '', cats: [], catOff: [], widgets: null, periodo: 'mes', meses: 6, radar: {}, lidas: {}, ia: { permitido: false } },
    versao: J.VERSAO_DADOS, nextId: 1
  });

  /* ---- validação: backup, link de importação e nuvem passam por aqui antes de chegar à tela ---- */
  const MES = /^\d{4}-(0[1-9]|1[0-2])$/, DATA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
  const obj = (x) => x && typeof x === 'object' && !Array.isArray(x);
  const num = (v) => { const n = typeof v === 'number' ? v : parseFloat(v); return isFinite(n) ? J.r2(n) : 0; };
  const txt = (v, max) => (v == null ? '' : String(v)).slice(0, max || 160);
  const int = (v, a, b, pad) => { const n = parseInt(v, 10); return isNaN(n) ? pad : Math.min(b, Math.max(a, n)); };
  const data = (v) => (DATA.test(v) ? v : J.HOJE), mes = (v, pad) => (MES.test(v) ? v : pad);
  const comum = (x) => { x.desc = txt(x.desc) || 'Sem descrição'; x.valor = num(x.valor); if (x.pag != null) x.pag = txt(x.pag, 60); ['ident', 'forma', 'obs'].forEach((k) => { if (x[k] != null) x[k] = txt(x[k], k === 'obs' ? 500 : 80); }); if (x.cat != null) x.cat = txt(x.cat, 30); if (x.tipo != null) x.tipo = txt(x.tipo, 40); };
  const REGRAS = {
    receitas: (x) => { comum(x); x.data = data(x.data); if (x.recebido != null) x.recebido = num(x.recebido); },
    despesas: (x) => { comum(x); x.data = data(x.data); x.pago = x.pago !== false; },
    fixas: (x) => { comum(x); x.kind = x.kind === 'rec' ? 'rec' : 'desp'; x.dia = int(x.dia, 1, 31, 1); x.inicio = mes(x.inicio, J.MES_ATUAL); x.fim = mes(x.fim, null); x.cada = int(x.cada, 1, 12, 1); if (x.valores != null) { const o = {}; if (obj(x.valores)) Object.keys(x.valores).forEach((m) => { if (MES.test(m)) o[m] = num(x.valores[m]); }); x.valores = o; } },
    parcelas: (x) => { comum(Object.assign(x, { valor: x.total })); delete x.valor; x.total = num(x.total); x.n = int(x.n, 1, 120, 1); x.inicio = mes(x.inicio, J.MES_ATUAL); if (x.dia != null) x.dia = int(x.dia, 1, 31, 10); if (x.data != null) x.data = data(x.data); if (x.canceladaEm != null) x.canceladaEm = mes(x.canceladaEm, null); },
    atrasadas: (x) => { comum(x); x.juros = num(x.juros); x.venc = DATA.test(x.venc) ? x.venc : ''; if (x.taxa != null) x.taxa = num(x.taxa); if (x.minimo != null) x.minimo = num(x.minimo); x.pago = !!x.pago; },
    contas: (x) => { x.nome = txt(x.nome, 60) || 'Conta'; x.saldoInicial = num(x.saldoInicial); x.desde = mes(x.desde, J.MES_ATUAL); },
    cartoes: (x) => { x.nome = txt(x.nome, 60) || 'Cartão'; x.limite = num(x.limite); x.fechamento = int(x.fechamento, 1, 31, 3); x.vencimento = int(x.vencimento, 1, 31, 10); if (x.final != null) x.final = txt(x.final, 4).replace(/\D/g, ''); if (x.tom != null) x.tom = int(x.tom, 0, 5, 0); },
    metas: (x) => { x.nome = txt(x.nome, 80) || 'Meta'; x.alvo = num(x.alvo); x.guardado = num(x.guardado); x.prazo = mes(x.prazo, ''); if (x.desc != null) x.desc = txt(x.desc, 300); x.aportes = (Array.isArray(x.aportes) ? x.aportes : []).filter(obj).map((a) => ({ data: data(a.data), valor: num(a.valor) })); if (x.conquistadaEm != null && !DATA.test(x.conquistadaEm)) delete x.conquistadaEm; },
    transferencias: (x) => { comum(x); x.data = data(x.data); x.de = txt(x.de, 60); x.para = txt(x.para, 60); }
  };

  J.normalizar = (d) => {
    const v = J.vazio();
    Object.keys(v).forEach((k) => { if (d[k] == null) d[k] = v[k]; });
    LISTAS.forEach((k) => { d[k] = (Array.isArray(d[k]) ? d[k] : []).filter(obj); });
    const c = obj(d.config) ? d.config : {};
    /* versão 5: a identidade do app passou a ser o escuro grafite. Muda uma vez só; a escolha feita depois em Preferências vale sempre */
    if (!c.temaV5 && c.tema !== 'claro') c.tema = 'escuro';
    d.config = Object.assign({}, v.config, c, { temaV5: true });
    ['recIgnorar', 'cats', 'catOff'].forEach((k) => { if (!Array.isArray(d.config[k])) d.config[k] = []; });
    ['orc', 'radar', 'lidas', 'ia'].forEach((k) => { if (!obj(d.config[k])) d.config[k] = {}; });
    d.config.nome = txt(d.config.nome, 60);
    Object.keys(d.config.orc).forEach((k) => { d.config.orc[k] = num(d.config.orc[k]); });
    if (['mes', '3m', '6m', '12m', 'ano'].indexOf(d.config.periodo) < 0) d.config.periodo = 'mes';
    if ([3, 6, 12].indexOf(+d.config.meses) < 0) d.config.meses = 6;
    /* ids: inteiros e únicos em todas as listas */
    let max = 0; const vistos = {};
    LISTAS.forEach((k) => d[k].forEach((x) => { const n = Number(x.id); x.id = Number.isSafeInteger(n) && n > 0 ? n : 0; if (x.id > max) max = x.id; }));
    LISTAS.forEach((k) => d[k].forEach((x) => { const ch = k + x.id; if (!x.id || vistos[ch]) x.id = ++max; vistos[k + x.id] = 1; REGRAS[k](x); }));
    d.nextId = Number.isSafeInteger(d.nextId) && d.nextId > max ? d.nextId : max + 1;
    /* marcações por mês */
    const pg = {}; if (obj(d.pagos)) Object.keys(d.pagos).forEach((m) => { if (MES.test(m) && Array.isArray(d.pagos[m])) pg[m] = d.pagos[m].filter((x) => Number.isSafeInteger(x) || /^p\d+$/.test(x)); }); d.pagos = pg;
    const rc = {}; if (obj(d.recebidos)) Object.keys(d.recebidos).forEach((m) => { if (!MES.test(m) || !obj(d.recebidos[m])) return; rc[m] = {}; Object.keys(d.recebidos[m]).forEach((i) => { if (/^\d+$/.test(i)) rc[m][i] = num(d.recebidos[m][i]); }); }); d.recebidos = rc;
    const ft = {}; if (obj(d.faturas)) Object.keys(d.faturas).forEach((k) => { const f = d.faturas[k]; if (/^\d+:\d{4}-\d{2}$/.test(k) && obj(f)) ft[k] = { conta: txt(f.conta, 60), valor: num(f.valor), em: data(f.em) }; }); d.faturas = ft;
    d.historico = (Array.isArray(d.historico) ? d.historico : []).filter(obj).slice(0, 200);
    d.versao = J.VERSAO_DADOS;
    return d;
  };

  J.carregar = () => {
    let bruto = null;
    try { bruto = localStorage.getItem(CHAVE); } catch (e) { /* sem acesso */ }
    if (!bruto) return J.vazio();
    try {
      const d = JSON.parse(bruto);
      if (!d || !Array.isArray(d.receitas)) return J.vazio();
      /* cópia de segurança única antes de migrar para a versão 5 */
      if (d.versao !== J.VERSAO_DADOS) { try { if (!localStorage.getItem(J.CHAVE_COPIA)) localStorage.setItem(J.CHAVE_COPIA, bruto); } catch (e) { /* ignora */ } }
      return J.normalizar(d);
    } catch (e) { return J.vazio(); }
  };

  J.salvar = () => { J.limparCache && J.limparCache(); try { localStorage.setItem(CHAVE, JSON.stringify(J.dados)); } catch (e) { J.toast('Não consegui salvar neste navegador. Exporte um backup para não perder os dados.'); } };
  J.novoId = () => J.dados.nextId++;
  J.porId = (lista, id) => lista.find((x) => x.id === id);

  /* ---- histórico de alterações importantes (fica junto com os dados) ---- */
  J.registrar = (acao, lista, item, antes) => {
    const h = { em: new Date().toISOString(), acao, lista: lista || '', desc: txt(item && (item.desc || item.nome)), valor: num(item && (item.valor != null ? item.valor : item.total != null ? item.total : item.alvo)) };
    if (antes) h.antes = JSON.parse(JSON.stringify(antes));
    J.dados.historico.unshift(h); if (J.dados.historico.length > 200) J.dados.historico.length = 200;
  };
  /* Traz de volta um item excluído. Devolve false se já não der. */
  J.restaurarHistorico = (i) => {
    const h = J.dados.historico[i]; if (!h || h.acao !== 'excluiu' || !h.antes || LISTAS.indexOf(h.lista) < 0) return false;
    const x = JSON.parse(JSON.stringify(h.antes)); if (J.porId(J.dados[h.lista], x.id)) return false;
    J.dados[h.lista].push(x); delete h.antes; J.registrar('restaurou', h.lista, x); return true;
  };

  J.temDados = (d) => { d = d || J.dados; return ['receitas', 'despesas', 'fixas', 'parcelas', 'atrasadas', 'contas', 'cartoes', 'metas', 'transferencias'].some((k) => (d[k] || []).length > 0); };
  J.exportar = () => JSON.stringify({ app: 'jarvis-financas', versao: J.VERSAO_DADOS, exportadoEm: J.HOJE, dados: J.dados }, null, 1);
  J.lerBackup = (texto) => {
    let d = JSON.parse(texto);
    if (d && d.app === 'jarvis-financas' && d.dados) d = d.dados;
    if (!d || !Array.isArray(d.receitas) || !Array.isArray(d.despesas) || !Array.isArray(d.fixas)) throw new Error('formato');
    return J.normalizar(d);
  };

  /* Lembrete de backup: nunca exportou, ou o último tem mais de 7 dias (só quando há dados) */
  J.backupAtrasado = () => {
    const D = J.dados, tem = D.receitas.length + D.despesas.length + D.fixas.length + D.parcelas.length + D.atrasadas.length > 0;
    if (J.nuvem && J.nuvem.logado() && J.nuvem.ultimaSinc() && Date.now() - Date.parse(J.nuvem.ultimaSinc()) < 7 * 864e5) return false; /* backup automático na nuvem em dia */
    return tem && (!D.config.ultimoBackup || J.diasAte(D.config.ultimoBackup) <= -7);
  };

  J.dados = J.carregar();

  /* Nomes para o seletor de conta. Com contas cadastradas, mostra as suas; sem nenhuma, a lista padrão. */
  J.nomesContas = (sel) => {
    const D = J.dados, nomes = [], add = (n) => { if (n && nomes.indexOf(n) < 0) nomes.push(n); };
    D.contas.forEach((c) => add(c.nome)); D.cartoes.forEach((c) => add(c.nome));
    if (D.contas.length) { ['Dinheiro', 'Vale-refeição'].forEach(add); D.despesas.concat(D.receitas, D.fixas, D.parcelas).forEach((x) => add(x.pag)); } else J.CONTAS_PADRAO.forEach(add);
    add(sel);
    return nomes;
  };
  J.contaPadrao = () => (J.dados.contas[0] ? (J.dados.contas.find((c) => c.nome === J.dados.config.contaPadrao) || J.dados.contas[0]).nome : 'Conta corrente');
})(window.J);
