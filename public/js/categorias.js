/* Jarvis Finance · categorias (padrão + personalizadas), formas de pagamento e sugestão de categoria pelo texto */
'use strict';
(function (J) {
  /* "pai": a categoria também conta no limite da categoria geral (Alimentação) */
  const PADRAO = [
    { id: 'mercado', nome: 'Mercado', cor: '#34D399', pai: 'alimentacao' },
    { id: 'acougue', nome: 'Açougue', cor: '#F87171', pai: 'alimentacao' },
    { id: 'padaria', nome: 'Padaria', cor: '#FCD34D', pai: 'alimentacao' },
    { id: 'restaurante', nome: 'Restaurante', cor: '#FB923C', pai: 'alimentacao' },
    { id: 'hamburgueria', nome: 'Hamburgueria', cor: '#D97706', pai: 'alimentacao' },
    { id: 'pizzaria', nome: 'Pizzaria', cor: '#FB7185', pai: 'alimentacao' },
    { id: 'lanchonete', nome: 'Lanchonete', cor: '#FDBA74', pai: 'alimentacao' },
    { id: 'alimentacao', nome: 'Alimentação', cor: '#A3E635' },
    { id: 'transporte', nome: 'Transporte', cor: '#FBBF24' },
    { id: 'combustivel', nome: 'Combustível', cor: '#CA8A04' },
    { id: 'moradia', nome: 'Moradia', cor: '#60A5FA' },
    { id: 'saude', nome: 'Saúde', cor: '#F472B6' },
    { id: 'educacao', nome: 'Educação', cor: '#22D3EE' },
    { id: 'lazer', nome: 'Lazer', cor: '#A78BFA' },
    { id: 'assinaturas', nome: 'Assinaturas', cor: '#818CF8' },
    { id: 'compras', nome: 'Compras', cor: '#E879F9' },
    { id: 'outros', nome: 'Outros', cor: '#94A3B8' }
  ];
  J.CORES_CAT = ['#34D399', '#60A5FA', '#FBBF24', '#F472B6', '#A78BFA', '#22D3EE', '#FB923C', '#E879F9', '#A3E635', '#F87171', '#94A3B8'];
  J.FORMAS = ['Pix', 'Cartão de crédito', 'Cartão de débito', 'Dinheiro', 'Boleto', 'Transferência', 'Débito automático', 'Vale-refeição', 'Outra'];
  /* Necessidades (regra 50/30/20): o que mantém a casa funcionando */
  J.NECESSIDADES = ['moradia', 'mercado', 'acougue', 'padaria', 'alimentacao', 'transporte', 'combustivel', 'saude', 'educacao'];

  let lista = null, mapa = null, dono = null;
  /* o nome aparece na tela em vários lugares: aqui ele já sai sem caracteres de HTML */
  J.limpaNome = (s) => String(s == null ? '' : s).replace(/[<>&"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
  const montar = () => {
    const c = (J.dados && J.dados.config) || {};
    if (lista && dono === c) return;
    dono = c;
    lista = PADRAO.map((x) => Object.assign({}, x));
    (Array.isArray(c.cats) ? c.cats : []).forEach((x) => {
      const id = String(x.id || ''), nome = J.limpaNome(x.nome);
      if (!/^c\d+$/.test(id) || !nome) return;
      lista.push({ id, nome, cor: /^#[0-9a-f]{6}$/i.test(x.cor) ? x.cor : '#94A3B8', propria: true });
    });
    const base = {}; lista.forEach((x) => { base[x.id] = x; });
    /* categoria desconhecida (ex.: backup antigo) nunca quebra a tela: vira "Outros" */
    mapa = new Proxy(base, { get: (o, k) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : o.outros) });
  };
  J.resetCats = () => { lista = null; };
  Object.defineProperty(J, 'CATS', { get: () => { montar(); return lista; } });
  Object.defineProperty(J, 'CAT', { get: () => { montar(); return mapa; } });
  J.temCat = (id) => J.CATS.some((c) => c.id === id);

  const usada = (id) => { const D = J.dados; return D.despesas.some((d) => d.cat === id) || D.fixas.some((d) => d.cat === id) || D.parcelas.some((d) => d.cat === id); };
  J.catUsada = usada;
  /* Para os seletores: sem as ocultas; "Alimentação" (geral) só aparece para quem já a usa */
  J.catsAtivas = (sel) => {
    const off = J.dados.config.catOff || [];
    return J.CATS.filter((c) => c.id === sel || c.id === 'outros' || (off.indexOf(c.id) < 0 && (c.id !== 'alimentacao' || usada('alimentacao'))));
  };

  /* do mais específico para o mais geral */
  const CHAVES = [
    ['acougue', /a[cç]ougue|churrasco|\bcarnes?\b|picanha|frigor[ií]fico|frango assado/],
    ['padaria', /padaria|p[aã]o\b|p[aã]es|confeitaria|\bbolos?\b/],
    ['hamburgueria', /hamb[uú]rgu|burg(uer|er)|mc ?donald|\bbk\b|smash/],
    ['pizzaria', /pizz/],
    ['lanchonete', /lanch|salgado|pastel|a[cç]a[ií]|sorvete|cafeteria|\bcaf[eé]\b|coxinha|hot ?dog|cachorro[- ]quente/],
    ['restaurante', /restaurante|almo[cç]o|jantar|sushi|marmita|ifood|delivery|rappi|refei[cç][aã]o|rod[ií]zio|comida|alimenta[cç]/],
    ['mercado', /mercado|supermerc|hortifr|sacol[aã]o|feira|atacad|fruta|verdura|bebida|refrigerante|compras do m[eê]s|mercearia|doces?\b/],
    ['combustivel', /gasolina|combust|etanol|[aá]lcool|diesel|posto|abastec|\bgnv\b/],
    ['transporte', /uber|\b99\b|[oô]nibus|metr[oô]|\btrem\b|t[aá]xi|passagem|bilhete|estacionamento|ped[aá]gio|carro|moto|oficina|pneu|ipva|licenciamento/],
    ['saude', /farm[aá]cia|drogaria|rem[eé]dio|m[eé]dic|consulta|dentista|exame|academia|hospital|plano de sa|psic[oó]log|terapia|vacina|[oó]tica|[oó]culos/],
    ['assinaturas', /netflix|spotify|assinatura|streaming|\bprime\b|disney|youtube|icloud|\bhbo\b|globoplay/],
    ['lazer', /cinema|\bbar\b|\bshow\b|viagem|passeio|jogo|festa|ingresso|cerveja|balada/],
    ['educacao', /curso|livro|escola|faculdade|mensalidade|material/],
    ['moradia', /aluguel|\bluz\b|energia|[aá]gua|\bg[aá]s\b|internet|condom[ií]nio|iptu|\bcasa\b/],
    ['compras', /roupa|t[eê]nis|sapato|camis|cal[cç]a|celular|eletr[oô]n|shopping|loja|presente|m[oó]ve|amazon|shopee|mercado livre|magalu|perfume/]
  ];
  J.adivinhaCat = (t) => {
    t = String(t || '').toLowerCase();
    const propria = J.CATS.find((c) => c.propria && t.indexOf(c.nome.toLowerCase()) >= 0); if (propria) return propria.id;
    if (/mercado livre/.test(t)) return 'compras';
    const c = CHAVES.find((x) => x[1].test(t)); return c ? c[0] : 'outros';
  };
})(window.J);
