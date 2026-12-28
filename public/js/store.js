/* Jarvis Finanças · armazenamento local, migração e backup */
'use strict';
(function (J) {
  const CHAVE = 'jarvis-financas-v2';
  const CHAVE_COPIA = 'jarvis-financas-copia-antes-v4';

  J.vazio = () => ({
    receitas: [], despesas: [], fixas: [], parcelas: [], atrasadas: [],
    pagos: {}, recebidos: {},
    contas: [], cartoes: [], metas: [],
    config: { nome: '', tema: 'auto', temaAuto: true, ocultar: false, orc: {}, recIgnorar: [], ultimoBackup: '' },
    versao: 4, nextId: 1
  });

  J.normalizar = (d) => {
    const v = J.vazio();
    Object.keys(v).forEach((k) => { if (d[k] == null) d[k] = v[k]; });
    /* antes do tema automático, "escuro" era só o padrão: passa a seguir o aparelho uma única vez (dá para fixar em Configurações) */
    if (d.config && !d.config.temaAuto && d.config.tema !== 'claro') d.config.tema = 'auto';
    d.config = Object.assign({}, v.config, d.config || {}, { temaAuto: true });
    if (!Array.isArray(d.config.recIgnorar)) d.config.recIgnorar = [];
    d.config.orc = d.config.orc || {};
    // maior id em uso, para nunca repetir
    let max = 0;
    ['receitas', 'despesas', 'fixas', 'parcelas', 'atrasadas', 'contas', 'cartoes', 'metas'].forEach((k) => d[k].forEach((x) => { if (x.id > max) max = x.id; }));
    if (!d.nextId || d.nextId <= max) d.nextId = max + 1;
    d.versao = 4;
    return d;
  };

  J.carregar = () => {
    let bruto = null;
    try { bruto = localStorage.getItem(CHAVE); } catch (e) { /* sem acesso */ }
    if (!bruto) return J.vazio();
    try {
      const d = JSON.parse(bruto);
      if (!d || !Array.isArray(d.receitas)) return J.vazio();
      // cópia de segurança única antes de migrar para a versão 4
      if (d.versao !== 4) { try { if (!localStorage.getItem(CHAVE_COPIA)) localStorage.setItem(CHAVE_COPIA, bruto); } catch (e) { /* ignora */ } }
      return J.normalizar(d);
    } catch (e) { return J.vazio(); }
  };

  J.salvar = () => { J.limparCache && J.limparCache(); try { localStorage.setItem(CHAVE, JSON.stringify(J.dados)); } catch (e) { J.toast('Não consegui salvar neste navegador.'); } };
  J.novoId = () => J.dados.nextId++;
  J.porId = (lista, id) => lista.find((x) => x.id === id);

  J.exportar = () => JSON.stringify({ app: 'jarvis-financas', versao: 4, exportadoEm: J.HOJE, dados: J.dados }, null, 1);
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

  /* nomes de contas e cartões para os seletores */
  J.nomesContas = () => {
    const nomes = [];
    J.dados.contas.forEach((c) => nomes.push(c.nome));
    J.dados.cartoes.forEach((c) => nomes.push(c.nome));
    J.CONTAS_PADRAO.forEach((n) => { if (nomes.indexOf(n) < 0) nomes.push(n); });
    return nomes;
  };
})(window.J);
