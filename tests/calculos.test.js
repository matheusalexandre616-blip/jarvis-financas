/* Testes dos cálculos do Jarvis (node --test tests/). Carrega os scripts do app num ambiente simulado com data fixa. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ARQ = ['util.js', 'store.js', 'calc.js', 'analista.js', 'notif.js'];

function carregar(dados, hoje) {
  const RealDate = Date, fixo = new RealDate(hoje + 'T12:00:00');
  class FakeDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(fixo.getTime()); } static now() { return fixo.getTime(); } }
  const mem = {};
  const ctx = { console, Intl, Math, JSON, Object, Array, String, Number, isNaN, parseInt, parseFloat, Date: FakeDate,
    localStorage: { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } } };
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

test('mês: receitas, fixos, variáveis, parcelas e saldo', () => {
  const J = carregar(base(), '2026-12-18');
  const k = J.doMes('2026-12');
  assert.equal(k.totRec, 6000);            // freela 1000 + salário 5000 (dia 5 já passou)
  assert.equal(k.totFix, 2100);            // aluguel + internet (último mês)
  assert.equal(k.totVar, 400);
  assert.equal(k.totParc, 333.33);         // 1000/3 arredondado
  assert.equal(k.totDesp, 2833.33);
  assert.equal(k.saldo, 3166.67);
  assert.equal(k.pend.length, 3);          // cinema, internet, parcela
  assert.equal(J.doMes('2027-01').totFix, 2000); // internet encerrou em dezembro
});

test('parcelas somam o total da compra (sem sumir centavos além do arredondamento)', () => {
  const J = carregar(base(), '2026-12-18');
  const soma = ['2026-11', '2026-12', '2027-01'].reduce((a, m) => a + J.doMes(m).totParc, 0);
  assert.ok(Math.abs(soma - 1000) <= 0.01);
  assert.equal(J.doMes('2027-02').totParc, 0);
});

test('receita fixa futura no mês atual ainda não conta como recebida', () => {
  const d = base(); d.fixas[0].dia = 28;
  const J = carregar(d, '2026-12-18');
  assert.equal(J.doMes('2026-12').totRec, 1000);
  assert.equal(J.doMes('2026-12').aReceber, 5000);
});

test('saldo da conta: inicial + recebido − pago na conta', () => {
  const J = carregar(base(), '2026-12-18');
  // 500 + 1000 + 5000 − 300 (mercado pago) − 2000 (aluguel pago)
  assert.equal(J.saldoConta(J.dados.contas[0], '2026-12'), 4200);
});

test('fatura do cartão e vencimento', () => {
  const J = carregar(base(), '2026-12-18');
  const f = J.fatura(J.dados.cartoes[0], '2026-12');
  assert.equal(f.total, 433.33);           // cinema 100 + parcela 333,33
  assert.equal(f.venc, '2026-12-15');
  assert.equal(f.paga, false);
});

test('fluxo projetado: partida, entradas, saídas e dia negativo', () => {
  const J = carregar(base(), '2026-12-18');
  const f = J.fluxoProjetado(30);
  // partida: saldo das contas até novembro (500, conta começa em dezembro → 0 meses antes) + dezembro até hoje
  assert.equal(f.inicio, 500 + 6000 - 2300);
  // fatura de dezembro (15/12) já venceu → conta hoje; internet 25/12; janeiro: salário 05/01, aluguel 10/01, parcela na fatura 15/01
  const saidasEsperadas = 433.33 + 100 + 2000 + 333.33;
  assert.equal(f.saidas, J.r2(saidasEsperadas));
  assert.equal(f.entradas, 5000);
  assert.equal(f.final, J.r2(f.inicio + 5000 - saidasEsperadas));
  assert.equal(f.negativo, null);
});

test('fluxo avisa o dia em que fica negativo', () => {
  const d = base(); d.despesas.push({ id: 20, desc: 'Viagem', cat: 'lazer', valor: 9000, data: '2026-12-22', pag: 'Banco A', pago: false });
  const J = carregar(d, '2026-12-18');
  const f = J.fluxoProjetado(30);
  assert.equal(f.negativo.data, '2026-12-22');
});

test('simulador de dívidas: avalanche nunca paga mais juros que bola de neve', () => {
  const J = carregar(base(), '2026-12-18');
  const ds = [{ id: 1, desc: 'Rotativo', valor: 3000, juros: 0, taxa: 14, minimo: 150 }, { id: 2, desc: 'Empréstimo', valor: 5000, juros: 0, taxa: 4, minimo: 250 }, { id: 3, desc: 'Luz', valor: 400, juros: 0, taxa: 1, minimo: 0 }];
  const av = J.simularDividas(ds, 1000, 'avalanche'), bn = J.simularDividas(ds, 1000, 'bola');
  assert.ok(av.ok && bn.ok);
  assert.ok(av.juros <= bn.juros);
  assert.equal(av.ordem[0].desc, 'Rotativo');
  assert.equal(bn.ordem[0].desc, 'Luz');
  assert.ok(Math.abs(av.pago - (8400 + av.juros)) < 0.05); // total pago = principal + juros
});

test('simulador: uma dívida sem juros quita em ceil(saldo/pagamento) meses', () => {
  const J = carregar(base(), '2026-12-18');
  const r = J.simularDividas([{ id: 1, desc: 'X', valor: 1000, juros: 0, taxa: 0, minimo: 0 }], 300, 'avalanche');
  assert.equal(r.meses, 4); assert.equal(r.juros, 0); assert.equal(r.pago, 1000);
});

test('simulador: pagamento menor que os juros não quita', () => {
  const J = carregar(base(), '2026-12-18');
  const r = J.simularDividas([{ id: 1, desc: 'X', valor: 10000, juros: 0, taxa: 10, minimo: 0 }], 500, 'avalanche');
  assert.equal(r.ok, false);
});

test('reserva de emergência: 6x os fixos do mês e fôlego pela meta', () => {
  const d = base(); d.metas = [{ id: 30, nome: 'Reserva de emergência', alvo: 12000, guardado: 3150, prazo: '' }];
  const J = carregar(d, '2026-12-18');
  const r = J.reserva();
  assert.equal(r.custo, 2100); assert.equal(r.alvo, 12600); assert.equal(r.folego, 1.5);
});

test('analista: 50/30/20, por dia e ritmo do orçamento', () => {
  const J = carregar(base(), '2026-12-18');
  const a = J.analise('2026-12');
  assert.equal(a.renda, 6000);
  assert.equal(a.regra.necess, 2400);      // moradia 2100 + alimentação 300
  assert.equal(a.regra.desejos, 433.33);   // lazer 100 + outros (parcela) 333,33
  assert.equal(a.livre, 3166.67);
  assert.equal(a.diasRest, 14);            // 18 a 31
  assert.equal(a.porDia, J.r2(3166.67 / 14));
  // alimentação: 300 em 18 dias → 516,67 no mês, acima do limite de 400 (estimativa)
  assert.equal(a.ritmo.length, 1);
  assert.equal(a.ritmo[0].proj, 516.67);
});

test('backup atrasado só quando há dados e passou de 7 dias', () => {
  const d = base(); d.config.ultimoBackup = '2026-12-15';
  assert.equal(carregar(d, '2026-12-18').backupAtrasado(), false);
  assert.equal(carregar(d, '2026-12-22').backupAtrasado(), true);
  assert.equal(carregar(null, '2026-12-22').backupAtrasado(), false);
});

test('mês anterior acompanhado e não pago entra como vencido', () => {
  const d = base(); d.pagos['2026-11'] = [];
  const J = carregar(d, '2026-12-18');
  assert.equal(J.contasVencidas().filter((x) => x.data.startsWith('2026-11')).length, 3);
  assert.equal(J.fluxoProjetado(30).atrasadas >= 3, true);
});

test('agenda do servidor: avisos às 10h de Brasília, fatura agrupada e aviso antecipado', () => {
  const d = base(); d.config.notif = { ativo: true, venc: true, dias: 1, orc: true, backup: true, saldo: true };
  const J = carregar(d, '2026-12-18');
  const ag = J.notif.agenda(30);
  assert.ok(ag.every((x) => /T10:00:00-03:00$/.test(x.enviar_em)));
  const fatJan = ag.filter((x) => x.tag.startsWith('ag:2027-01-15:c9'));
  assert.equal(fatJan.map((x) => x.enviar_em.slice(0, 10)).join(), '2027-01-14,2027-01-15,2027-01-16');
  assert.match(fatJan[1].titulo, /^Fatura Nubank vence hoje/);
  assert.match(fatJan[0].titulo, /^Fatura Nubank vence amanhã/);
  assert.match(fatJan[1].corpo, /333,33/);
  const internet = ag.find((x) => x.tag === 'ag:2026-12-25:contas:dia');
  assert.equal(internet.titulo, 'Internet vence hoje');
  assert.ok(!ag.some((x) => x.enviar_em < '2026-12-18'));       // nada no passado
  assert.equal(new Set(ag.map((x) => x.tag + x.enviar_em)).size, ag.length); // sem repetidos
});

test('agenda respeita o modo discreto (sem valores na tela bloqueada)', () => {
  const d = base(); d.config.ocultar = true; d.config.notif = { ativo: true, venc: true, dias: 0, saldo: false };
  const J = carregar(d, '2026-12-18');
  assert.ok(J.notif.agenda(30).every((x) => !/R\$/.test(x.corpo)));
});
