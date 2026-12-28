/* Testes de metas, orçamento, recorrentes, cartão, comparativo, gastos por dia e exportação. Dados fictícios. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregar, base } = require('./apoio.js');

const HOJE = '2026-12-18';
const gasto = (id, desc, valor, data, cat) => ({ id, desc, cat: cat || 'assinaturas', valor, data, pag: 'Nubank', pago: true });

test('meta: quanto guardar por mês até a data, sem faltar centavo', () => {
  const J = carregar(base(), HOJE);
  const p = J.planoMeta({ alvo: 1000, guardado: 0, prazo: '2027-03' });
  assert.equal(p.meses, 3); assert.equal(p.porMes, 333.34); assert.ok(p.porMes * 3 >= 1000);
  assert.equal(J.planoMeta({ alvo: 900, guardado: 300, prazo: '2026-12' }).porMes, 600); // prazo é este mês
  const v = J.planoMeta({ alvo: 900, guardado: 300, prazo: '2026-10' });
  assert.equal(v.vencida, true); assert.equal(v.porMes, 0);
  assert.equal(J.planoMeta({ alvo: 900, guardado: 300, prazo: '' }).porMes, 0);
  const ok = J.planoMeta({ alvo: 900, guardado: 950, prazo: '2026-10' });
  assert.equal(ok.atingida, true); assert.equal(ok.vencida, false); assert.equal(ok.falta, 0);
});

test('meta: comemora uma vez só e perde o selo se o valor cair', () => {
  const J = carregar(base(), HOJE), g = { alvo: 100, guardado: 100 };
  assert.equal(J.conferirMeta(g, 90), true); assert.equal(g.conquistadaEm, HOJE);
  g.guardado = 150; assert.equal(J.conferirMeta(g, 100), false);
  g.guardado = 50; assert.equal(J.conferirMeta(g, 150), false); assert.equal(g.conquistadaEm, undefined);
});

test('orçamento: avisa ao cruzar 80% e 100%, e não repete', () => {
  const J = carregar(base(), HOJE); // alimentação: 300 de 400 (75%)
  const add = (valor) => J.comAvisoOrc('alimentacao', '2026-12', () => J.dados.despesas.push({ id: J.novoId(), desc: 'X', cat: 'alimentacao', valor, data: HOJE, pag: 'Pix', pago: true }));
  assert.match(add(20), /80%/);
  assert.equal(add(10), '');
  assert.match(add(100), /passou do limite/);
  assert.equal(add(10), '');
  assert.equal(J.comAvisoOrc('lazer', '2026-12', () => {}), ''); // sem limite
});

test('recorrentes: detecta por meses seguidos, valor parecido e uma vez por mês', () => {
  const d = base();
  d.despesas.push(
    gasto(40, 'Streaming', 40, '2026-11-08'), gasto(41, 'streaming ', 45, '2026-12-08'),            // 2 meses, assinatura: entra
    gasto(42, 'Academia', 100, '2026-11-02', 'saude'), gasto(43, 'Academia', 100, '2026-12-02', 'saude'), // 2 meses, outra categoria: não
    gasto(44, 'Pilates', 90, '2026-10-02', 'saude'), gasto(45, 'Pilates', 90, '2026-11-02', 'saude'), gasto(46, 'Pilates', 90, '2026-12-02', 'saude'), // 3 meses: entra
    gasto(47, 'Jogos', 10, '2026-11-02'), gasto(48, 'Jogos', 50, '2026-12-02'),                      // valor muito diferente: não
    gasto(49, 'App', 10, '2026-11-02'), gasto(50, 'App', 10, '2026-12-02'), gasto(51, 'App', 10, '2026-12-09'), // duas no mês: não
    gasto(52, 'Velha', 10, '2026-08-02'), gasto(53, 'Velha', 10, '2026-09-02'),                      // parou: não
    gasto(54, 'Internet', 100, '2026-11-02'), gasto(55, 'Internet', 100, '2026-12-02'));             // já é fixo: não
  const J = carregar(d, HOJE), r = J.recorrentes();
  assert.equal(r.detectadas.map((x) => J.chaveDesc(x.desc)).join(), 'pilates,streaming');
  assert.equal(r.detectadas[1].valor, 45); assert.equal(r.detectadas[1].antes, 40);
  assert.equal(r.totFixas, 2100); assert.equal(r.totDet, 135); assert.equal(r.total, 2235); assert.equal(r.assinaturas, 45);
});

test('recorrentes: tornar fixo não muda o mês já lançado e some da lista', () => {
  const d = base(); d.despesas.push(gasto(40, 'Streaming', 40, '2026-11-08'), gasto(41, 'Streaming', 40, '2026-12-08'));
  const J = carregar(d, HOJE), dez = J.doMes('2026-12').totDesp, jan = J.doMes('2027-01').totDesp;
  J.tornarFixo(J.detectarRecorrentes()[0]); J.limparCache();
  assert.equal(J.doMes('2026-12').totDesp, dez);
  assert.equal(J.doMes('2027-01').totDesp, J.r2(jan + 40));
  assert.equal(J.detectarRecorrentes().length, 0);
});

test('recorrentes: ignorado não volta', () => {
  const d = base(); d.config.recIgnorar = ['streaming']; d.despesas.push(gasto(40, 'Streaming', 40, '2026-11-08'), gasto(41, 'Streaming', 40, '2026-12-08'));
  assert.equal(carregar(d, HOJE).detectarRecorrentes().length, 0);
});

test('compromissos: parcelas e fixos no cartão nos próximos meses', () => {
  const d = base(); d.fixas.push({ id: 60, kind: 'desp', desc: 'Plano', cat: 'assinaturas', valor: 50, dia: 5, inicio: '2026-12', fim: null, pag: 'Nubank' });
  const J = carregar(d, HOJE), c = J.compromissos('2026-12', 3); // TV: 3x de 333,33, de nov a jan
  assert.equal(c.map((x) => x.total).join(), '383.33,383.33,50');
  assert.equal(c[1].terminam[0].desc, 'TV'); assert.equal(c[1].renda, 5000);
  const f = J.faturasPrevistas('2026-12', 3);
  assert.equal(f.linhas.length, 1);                             // cartão genérico vazio fica de fora
  assert.equal(f.linhas[0].valores.join(), '333.33,483.33,50'); // plano (dia 5) e cinema (dia 20) passaram do fechamento (dia 3): janeiro
  const lo = J.limiteOcupado(J.dados.cartoes[0]);
  assert.equal(lo.futuras, 333.33); assert.equal(lo.aberto, 483.33); assert.equal(lo.total, 816.66);
});

test('comparativo: só com receitas no mês anterior', () => {
  const J = carregar(base(), HOJE);
  assert.equal(J.comparativo('2026-10').ok, false); // setembro sem receitas
  const c = J.comparativo('2026-12');
  assert.equal(c.ok, true);
  const l = (r) => c.linhas.find((x) => x.rot === r);
  assert.equal(l('Despesas').dif, 399.99); // a 1ª parcela da TV leva o centavo que sobra
  assert.equal(l('Recebido').dif, 1000);
  assert.equal(c.ate.dia, 18); assert.equal(c.ate.atual, 300); // cinema é dia 20
  assert.equal(carregar(base(), '2026-12-31').comparativo('2026-12').ate, null); // mês fechado
});

test('saldo diário termina no saldo total das contas', () => {
  const J = carregar(base(), HOJE), s = J.saldoDiario('2026-12');
  assert.equal(s.length, 18);
  assert.equal(s[0].v, 500);
  assert.equal(s[17].v, J.saldoTotal('2026-12'));
  assert.equal(J.saldoDiario('2027-01').length, 0);
});

test('gastos por dia: variáveis por padrão, tudo quando pedido', () => {
  const J = carregar(base(), HOJE), g = J.gastosPorDia('2026-12');
  assert.equal(g.dias.length, 31); assert.equal(g.total, 400); assert.equal(g.comGasto, 2);
  assert.equal(g.dias[4].nivel, 4); assert.equal(g.dias[0].nivel, 0);
  assert.equal(g.inicio, 2); // 1º de dezembro de 2026 é terça
  assert.equal(J.gastosPorDia('2026-12', true).total, J.doMes('2026-12').totDesp);
});

test('tema: vira escuro uma vez na versão 5; a escolha feita depois fica', () => {
  const v = base(); v.config.tema = 'auto';
  const J = carregar(v, HOJE); assert.equal(J.dados.config.tema, 'escuro');
  J.dados.config.tema = 'auto'; assert.equal(J.normalizar(J.dados).config.tema, 'auto');
  const d = base(); d.config.tema = 'claro'; assert.equal(carregar(d, HOJE).dados.config.tema, 'claro');
});

test('planilha: abas batem com os cálculos e o arquivo é um ZIP válido', () => {
  const d = base(); d.metas = [{ id: 30, nome: 'Viagem & <férias>', alvo: 1000, guardado: 100, prazo: '2027-03' }];
  const J = carregar(d, HOJE), abas = J.abasPlanilha('2026');
  assert.equal(abas.map((a) => a.nome).join(), 'Resumo 2026,Lançamentos,Parcelamentos,Metas');
  assert.equal(abas[0].linhas.find((l) => l[0] === 'Dezembro')[5], J.doMes('2026-12').totDesp);
  const z = Buffer.from(J.montarXLSX(abas));
  assert.equal(z.readUInt32LE(0), 0x04034b50); assert.equal(z.readUInt32LE(z.length - 22), 0x06054b50);
  assert.ok(z.includes('Viagem &amp; &lt;férias&gt;'));
  assert.equal(J.crc32(new TextEncoder().encode('123456789')), 0xCBF43926);
});

test('PDF: estrutura, índice de objetos e quebra de página', () => {
  const d = base(); for (let i = 0; i < 120; i++) d.despesas.push({ id: 100 + i, desc: `Compra (${i}) çã`, cat: 'lazer', valor: 1, data: '2026-12-01', pag: 'Pix', pago: true });
  const t = Buffer.from(carregar(d, HOJE).montarPDF('2026-12')).toString('latin1');
  assert.ok(t.startsWith('%PDF-1.4') && t.endsWith('%%EOF'));
  const xref = +t.match(/startxref\n(\d+)/)[1]; assert.equal(t.slice(xref, xref + 4), 'xref');
  [...t.slice(xref).matchAll(/(\d{10}) 00000 n/g)].forEach((m, i) => assert.ok(t.slice(+m[1]).startsWith(`${i + 1} 0 obj`)));
  assert.ok((t.match(/\/Type \/Page /g) || []).length >= 3);
});
