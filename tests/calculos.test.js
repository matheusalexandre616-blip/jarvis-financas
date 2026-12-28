/* Testes dos cálculos do Jarvis (node --test tests/). */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregar, base } = require('./apoio.js');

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

test('parcelas somam o total da compra exato, centavo por centavo', () => {
  const J = carregar(base(), '2026-12-18');
  const soma = ['2026-11', '2026-12', '2027-01'].reduce((a, m) => a + J.doMes(m).totParc, 0);
  assert.equal(J.r2(soma), 1000);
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
  assert.equal(f.total, 333.33);           // só a parcela: o cinema (20/12) passou do fechamento (dia 3) e cai em janeiro
  assert.equal(J.fatura(J.dados.cartoes[0], '2027-01').total, 433.33);
  assert.equal(f.venc, '2026-12-15');
  assert.equal(f.paga, false);
});

test('fluxo projetado: partida, entradas, saídas e dia negativo', () => {
  const J = carregar(base(), '2026-12-18');
  const f = J.fluxoProjetado(30);
  // partida: saldo das contas até novembro (500, conta começa em dezembro → 0 meses antes) + dezembro até hoje
  assert.equal(f.inicio, 500 + 6000 - 2300);
  // fatura de dezembro (15/12) já venceu → conta hoje; internet 25/12; janeiro: salário 05/01, aluguel 10/01, parcela na fatura 15/01
  const saidasEsperadas = 333.33 + 100 + 2000 + 433.33;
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
  assert.match(fatJan[1].corpo, /433,33/);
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
