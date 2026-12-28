/* Apoio dos testes: carrega os scripts do app num ambiente simulado com data fixa, e uma base de exemplo fictícia. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ARQ = ['util', 'categorias', 'store', 'calc', 'planos', 'analista', 'inteligencia', 'operacoes', 'relatorios', 'exportar', 'ui', 'charts', 'ferramentas', 'notif', 'voz', 'views/lancamentos'].map((x) => x + '.js');

function carregar(dados, hoje) {
  const RealDate = Date, fixo = new RealDate(hoje + 'T12:00:00');
  class FakeDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(fixo.getTime()); } static now() { return fixo.getTime(); } }
  const mem = {};
  const ctx = { console, Intl, Math, JSON, Object, Array, String, Number, Uint8Array, TextEncoder, isNaN, parseInt, parseFloat, Date: FakeDate,
    localStorage: { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } } };
  ctx.addEventListener = () => {}; ctx.setTimeout = setTimeout; ctx.clearTimeout = clearTimeout; ctx.innerWidth = 1200;
  ctx.window = ctx; ctx.navigator = { userAgent: 'node' }; ctx.location = { protocol: 'file:' }; ctx.document = { addEventListener() {} };
  if (dados) mem['jarvis-financas-v2'] = JSON.stringify(dados);
  vm.createContext(ctx);
  ARQ.forEach((f) => vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx, { filename: f }));
  ctx.J.toast = () => {};
  return ctx.J;
}

const base = () => ({
  receitas: [{ id: 1, desc: 'Freela', tipo: 'Freelance', valor: 1000, recebido: 1000, data: '2026-12-03', pag: 'Banco A' }],
  despesas: [
    { id: 2, desc: 'Mercado', cat: 'alimentacao', valor: 300, data: '2026-12-05', pag: 'Banco A', pago: true },
    { id: 3, desc: 'Cinema', cat: 'lazer', valor: 100, data: '2026-12-20', pag: 'Nubank', pago: false }
  ],
  fixas: [
    { id: 4, kind: 'rec', desc: 'Salário', tipo: 'Salário', valor: 5000, dia: 5, inicio: '2026-10', fim: null, pag: 'Banco A' },
    { id: 5, kind: 'desp', desc: 'Aluguel', cat: 'moradia', valor: 2000, dia: 10, inicio: '2026-10', fim: null, pag: 'Banco A' },
    { id: 6, kind: 'desp', desc: 'Internet', cat: 'moradia', valor: 100, dia: 25, inicio: '2026-10', fim: '2026-12', pag: 'Banco A' }
  ],
  parcelas: [{ id: 7, desc: 'TV', total: 1000, n: 3, inicio: '2026-11', pag: 'Nubank', cat: 'outros' }],
  atrasadas: [], pagos: { '2026-11': [5, 6, 'p7'], '2026-12': [5] }, recebidos: {},
  contas: [{ id: 8, nome: 'Banco A', saldoInicial: 500, desde: '2026-12' }],
  cartoes: [{ id: 9, nome: 'Nubank', limite: 2000, fechamento: 3, vencimento: 15 }],
  metas: [], config: { nome: '', tema: 'escuro', ocultar: false, orc: { alimentacao: 400 } }, versao: 4, nextId: 10
});

module.exports = { carregar, base };
