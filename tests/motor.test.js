/* Motor de lançamentos, comandos de texto, inteligência, relatórios e ferramentas do assistente. Dados fictícios. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { carregar, base } = require('./apoio.js');
const HOJE = '2026-12-18', abre = (d) => carregar(d || base(), HOJE);
const plano = (x) => JSON.parse(JSON.stringify(x));
const grava = (J, tipo, x, op) => { const r = J.validar(tipo, x); assert.deepEqual(plano(r.erros), {}); return J.gravar(tipo, r.v, op); };

test('texto: frase do enunciado vira despesa completa, com Pix e Mercado', () => {
  const J = abre(), it = J.interpretar('Gastei 85 reais no supermercado pelo Pix.');
  assert.equal(it.tipo, 'despesa'); assert.equal(it.valor, 85); assert.equal(J.CAT[it.cat].nome, 'Mercado'); assert.equal(it.ident, 'Supermercado'); assert.equal(it.forma, 'Pix'); assert.equal(it.duvidas.length, 0);
});
test('texto: categorias pedidas, receitas, parcelas, recorrentes e transferências', () => {
  const J = abre(), cat = (f) => J.CAT[J.interpretar(f).cat].nome;
  [['gastei 42,90 no açougue', 'Açougue'], ['paguei 12 na padaria', 'Padaria'], ['gastei 60 no restaurante', 'Restaurante'], ['comprei hambúrguer por 35', 'Hamburgueria'], ['pizza 70 reais', 'Pizzaria'], ['gastei 18 na lanchonete', 'Lanchonete'], ['uber 23,50', 'Transporte'], ['200 de gasolina', 'Combustível'], ['paguei 1.200 de aluguel', 'Moradia'], ['farmácia 45', 'Saúde'], ['paguei 300 do curso', 'Educação'], ['cinema 40 reais', 'Lazer'], ['paguei 55 da netflix', 'Assinaturas'], ['comprei um tênis por 299', 'Compras']].forEach((x) => assert.equal(cat(x[0]), x[1], x[0]));
  const r = J.interpretar('recebi 1.500 de freela'); assert.equal(r.tipo, 'receita'); assert.equal(r.valor, 1500); assert.equal(r.tipoRec, 'Freelance');
  const p = J.interpretar('comprei uma geladeira de 2400 em 12x no Nubank'); assert.equal(p.tipo, 'parcelado'); assert.equal(p.n, 12); assert.equal(p.valor, 2400); assert.equal(p.pag, 'Nubank');
  const p2 = J.interpretar('comprei um sofá em 10x de 150 no Nubank'); assert.equal(p2.valor, 1500);
  assert.equal(J.interpretar('pago 100 de internet todo mês').tipo, 'recorrente');
  assert.equal(J.interpretar('transferi 200 do Banco A para a poupança').tipo, 'transferencia');
  assert.equal(J.interpretar('quanto gastei no mercado?'), null);
});
test('texto: o que não ficou claro vira dúvida, em vez de ser gravado', () => {
  const J = abre(), n = J.dados.despesas.length, it = J.interpretar('gastei 50 com xyzabc');
  assert.ok(it.duvidas.includes('cat')); assert.equal(J.dados.despesas.length, n);
});
test('criar, editar e excluir despesa atualiza os totais e o histórico', () => {
  const J = abre(), antes = J.doMes('2026-12').totDesp, r = grava(J, 'despesa', { desc: 'Teste', valor: 10.1, data: '2026-12-10', cat: 'lazer', pag: 'Banco A', pago: true });
  assert.equal(J.doMes('2026-12').totDesp, J.r2(antes + 10.1));
  grava(J, 'despesa', { desc: 'Teste', valor: 20.2, data: '2026-11-10', cat: 'lazer', pag: 'Banco A', pago: true }, { id: r.item.id });
  assert.equal(J.doMes('2026-12').totDesp, antes); assert.equal(J.dados.historico[0].acao, 'editou');
  J.excluir('despesas', r.item.id); assert.equal(J.itemDe('d' + r.item.id), null);
  assert.ok(J.restaurarHistorico(0)); assert.ok(J.itemDe('d' + r.item.id));
});
test('validação recusa valor zero, data impossível e transferência para a mesma conta', () => {
  const J = abre();
  assert.ok(J.validar('despesa', { desc: 'x', valor: 0, data: '2026-12-10' }).erros.valor);
  assert.ok(J.validar('despesa', { desc: 'x', valor: 5, data: '2026-02-30' }).erros.data);
  assert.ok(J.validar('transferencia', { valor: 5, data: '2026-12-10', de: 'A', para: 'A' }).erros.para);
});
test('recorrente: mudar "deste mês em diante" preserva os meses anteriores', () => {
  const J = abre(), al = J.dados.fixas.find((f) => f.desc === 'Aluguel');
  grava(J, 'recorrente', { desc: 'Aluguel', valor: 2300, dia: 10, cat: 'moradia', pag: 'Banco A', kind: 'desp', inicio: al.inicio }, { id: al.id, escopo: 'frente', m: '2026-12' });
  const v = (m) => J.doMes(m).desp.filter((d) => d.desc === 'Aluguel').map((d) => d.valor);
  assert.deepEqual(plano(v('2026-11')), [2000]); assert.deepEqual(plano(v('2026-12')), [2300]); assert.deepEqual(plano(v('2027-01')), [2300]);
});
test('cancelar parcelas tira só as futuras das faturas', () => {
  const J = abre(), c = J.dados.cartoes[0], f1 = J.fatura(c, '2027-01').total;
  J.cancelarParcelas(7, '2027-01');
  assert.equal(J.r2(f1 - J.fatura(c, '2027-01').total), 333.33); assert.equal(J.doMes('2026-12').totParc, 333.33);
});
test('transferência não é receita nem despesa e não muda o saldo total', () => {
  const d = base(); d.contas.push({ id: 20, nome: 'Poupança', saldoInicial: 0, desde: '2026-12' }); d.nextId = 30;
  const J = abre(d), k = plano(J.doMes('2026-12').totDesp), s = J.saldoTotal('2026-12');
  grava(J, 'transferencia', { valor: 100, data: '2026-12-10', de: 'Banco A', para: 'Poupança' });
  assert.equal(J.doMes('2026-12').totDesp, k); assert.equal(J.saldoTotal('2026-12'), s);
});
test('compra no cartão depois do fechamento cai na fatura seguinte', () => {
  const J = abre(), c = J.dados.cartoes[0];
  assert.equal(J.mesFatura(c, '2026-12-02'), '2026-12'); assert.equal(J.mesFatura(c, '2026-12-04'), '2027-01');
});
test('futuro: separa confirmado de estimado e recalcula com as premissas', () => {
  const J = abre(), a = J.futuro(90), b = J.futuro(90, Object.assign(J.PREMISSAS(), { extra: 500 }));
  assert.equal(a.cenarios.length, 3); assert.ok(a.tot.lancado && a.tot.recorrente && a.tot.estimado);
  assert.ok(b.cenarios[2].final > a.cenarios[2].final); assert.equal(b.cenarios[1].final, a.cenarios[1].final);
});
test('saúde financeira: pesos somam 100% e sem renda não há nota', () => {
  const J = abre(), s = J.saude('2026-12'); assert.ok(s.ok); assert.ok(s.nota >= 0 && s.nota <= 100);
  assert.equal(Math.round(s.itens.reduce((a, i) => a + (i.nota == null ? 0 : i.pesoReal), 0)), 100);
  assert.equal(abre({ receitas: [], despesas: [] }).saude('2026-12').ok, false);
});
test('radar aponta cobrança repetida e respeita o "ignorar"', () => {
  const d = base(); d.despesas.push({ id: 11, desc: 'Mercado', cat: 'mercado', valor: 300, data: '2026-12-06', pag: 'Banco A', pago: true }); d.nextId = 12;
  const J = abre(d), x = J.radar().find((i) => i.tipo === 'dup'); assert.ok(x); assert.equal(x.chaves.length, 2);
  J.cfgRadar().ignorar.push(x.id); assert.ok(!J.radar().some((i) => i.id === x.id));
});
test('todos os relatórios fecham com colunas certas e exportam em CSV', () => {
  const J = abre(); assert.equal(J.RELATORIOS.length, 12);
  J.RELATORIOS.forEach((t) => { const r = J.relatorio(t[0], { de: '2026-12-01', ate: '2026-12-31' }); r.linhas.forEach((l) => assert.equal(l.length, r.cols.length, t[0])); assert.ok(J.montarCSV(r.cols, r.linhas).length > 5); assert.ok(J.relatorioPDF(r).length > 500); assert.ok(J.relatorioXLSX(r).length > 500); });
  const r = J.relatorio('categoria', { de: '2026-12-01', ate: '2026-12-31' });
  assert.equal(J.r2(r.linhas.reduce((a, l) => a + l[1], 0)), J.doMes('2026-12').totDesp);
});
test('CSV neutraliza fórmulas', () => { const J = abre(); assert.ok(!/(^|;)"?=1/m.test(J.montarCSV([['a', 't']], [['=1+1']]))); });
test('notificações não repetem chave', () => { const J = abre(), k = J.notif.lista().map((n) => n.chave); assert.equal(new Set(k).size, k.length); assert.ok(k.length); });
test('ferramentas da IA só leem: nada muda nos dados, nem ao propor alteração', () => {
  const J = abre(), F = J.ferramentas, a = JSON.stringify(J.dados), amostra = { propor_lancamento: { tipo: 'despesa', valor: 10, descricao: 'x' }, propor_alteracao: { chave: 'd2', acao: 'excluir' }, futuro: { dias: 90 }, gerar_relatorio: { tipo: 'categoria' }, gastos_por: { dimensao: 'categoria' } };
  Object.keys(F).forEach((n) => { const r = F[n](amostra[n] || {}); assert.ok(r && r.dados, n); });
  const b = JSON.parse(JSON.stringify(J.dados)); ['radar'].forEach((k) => { b.config[k] = JSON.parse(a).config[k]; }); assert.deepEqual(b, JSON.parse(a));
});
test('o servidor da IA declara exatamente as ferramentas do app', () => {
  const J = abre(), t = fs.readFileSync(path.join(__dirname, '..', 'supabase/functions/jarvis-ia/ferramentas.ts'), 'utf8');
  assert.deepEqual([...t.matchAll(/f\('([a-z_]+)'/g)].map((m) => m[1]).sort(), Object.keys(J.ferramentas).sort());
});
test('service worker guarda todos os scripts da página', () => {
  const p = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8'), sw = p('sw.js');
  [...p('index.html').matchAll(/src="(js\/[^"]+)"/g)].forEach((m) => assert.ok(sw.includes(`'${m[1]}'`), m[1]));
});
