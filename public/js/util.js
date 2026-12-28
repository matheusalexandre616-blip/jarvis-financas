/* Jarvis Finanças · utilidades, constantes e ícones */
'use strict';
window.J = window.J || {};

(function (J) {
  const pad = (n) => (n < 10 ? '0' : '') + n;
  /* "Hoje" no fuso do aparelho. Devolve true se o dia virou (o app instalado pode ficar dias aberto). */
  J.atualizarHoje = () => {
    const agora = new Date(), antes = J.HOJE;
    J.HOJE = `${agora.getFullYear()}-${pad(agora.getMonth() + 1)}-${pad(agora.getDate())}`;
    J.HOJE_DIA = agora.getDate();
    J.MES_ATUAL = J.HOJE.slice(0, 7);
    return !!antes && antes !== J.HOJE;
  };
  J.atualizarHoje();

  J.TIPOS_REC = ['Salário', 'Décimo terceiro', 'Vale-refeição', 'Freelance', 'Vendas', 'Rendimentos', 'Aluguel recebido', 'Outros'];
  J.CONTAS_PADRAO = ['Conta corrente', 'Santander', 'Bradesco', 'Nubank', 'Itaú', 'Banco do Brasil', 'Caixa', 'Inter', 'Cartão de crédito', 'Cartão de débito', 'Pix', 'Dinheiro', 'Vale-refeição', 'Vale RC', 'Outra'];
  J.MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  J.DIAS_SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

  J.pad = pad;
  J.addMeses = (m, n) => { let y = +m.slice(0, 4), mo = +m.slice(5, 7) - 1 + n; y += Math.floor(mo / 12); mo = ((mo % 12) + 12) % 12; return `${y}-${pad(mo + 1)}`; };
  J.mesesEntre = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7));
  J.diasNoMes = (m) => new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate();
  J.nomeMes = (m) => `${J.MESES[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}`;
  J.mesNome = (m) => J.MESES[+m.slice(5, 7) - 1];
  J.curtoMes = (m) => J.MESES[+m.slice(5, 7) - 1].slice(0, 3);
  J.dataNoMes = (m, dia) => `${m}-${pad(Math.min(Math.max(1, dia), J.diasNoMes(m)))}`;
  J.dataPadrao = (m) => (m >= J.MES_ATUAL ? J.HOJE : J.dataNoMes(m, 1)); /* olhando um mês passado, sugere o dia 1 dele */
  J.dia = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
  J.addDias = (d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
  J.diasAte = (d) => Math.round((new Date(d + 'T12:00') - new Date(J.HOJE + 'T12:00')) / 864e5);
  J.dataExtenso = () => { const d = new Date(); return `${J.DIAS_SEMANA[d.getDay()]}, ${d.getDate()} de ${J.MESES[d.getMonth()].toLowerCase()} de ${d.getFullYear()}`; };

  const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  J.fmtReal = (v) => moeda.format(v || 0);
  const numBR = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  J.fmtNum = (v) => numBR.format(v || 0);
  /* Máscara de moeda: os dígitos entram pelos centavos (359552 vira 3.595,52) */
  J.mascara = (txt) => {
    const neg = /-/.test(txt), dig = String(txt).replace(/\D/g, '').replace(/^0+/, '').slice(0, 13);
    if (!dig) return neg ? '-' : '';
    return (neg ? '-' : '') + numBR.format(parseInt(dig, 10) / 100);
  };
  J.fmt = (v) => (J.dados && J.dados.config && J.dados.config.ocultar ? 'R$ ••••' : moeda.format(v || 0));
  J.pct = (v) => `${(Math.round(v * 10) / 10).toLocaleString('pt-BR')}%`;
  J.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  J.parse = (t) => {
    let s = String(t == null ? '' : t).replace(/\s|R\$/g, '');
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    const n = parseFloat(s); return isNaN(n) ? 0 : Math.round(n * 100) / 100;
  };
  J.r2 = (n) => Math.round(n * 100) / 100;
  /* somas em centavos inteiros: nenhum erro de arredondamento acumulado */
  J.cent = (n) => Math.round((+n || 0) * 100);
  J.soma = (l) => l.reduce((a, x) => a + J.cent(x.valor), 0) / 100;
  J.somaRec = (l) => l.reduce((a, x) => a + J.cent(x.recebido), 0) / 100;
  J.semAcento = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  J.dataLonga = (d) => `${+d.slice(8, 10)} de ${J.MESES[+d.slice(5, 7) - 1].toLowerCase()} de ${d.slice(0, 4)}`;
  J.plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  J.porData = (a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0);
  J.variacao = (atual, ant) => (ant != null && ant !== 0 ? (atual - ant) / Math.abs(ant) * 100 : null);

  /* Ícones de traço fino, todos 24x24 */
  J.ICON = {
    home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
    list: 'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01',
    down: 'M12 5v14M5 12l7 7 7-7',
    up: 'M12 19V5M5 12l7-7 7 7',
    bank: 'M3 10h18M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18M12 3 3 8h18z',
    card: 'M3 6.5A1.5 1.5 0 0 1 4.5 5h15A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5zM3 10h18M7 15h4',
    layers: 'm12 3 9 5-9 5-9-5zM3 13l9 5 9-5',
    calendar: 'M4 6h16v14H4zM4 10h16M9 3v4M15 3v4',
    alert: 'M12 9v4M12 17h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
    target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
    chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
    spark: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z',
    gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    bell: 'M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0',
    eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    eyeOff: 'M3 3l18 18M10.6 10.6a3 3 0 0 0 4.2 4.2M9.9 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6',
    plus: 'M12 5v14M5 12h14',
    prev: 'M15 18l-6-6 6-6', next: 'M9 6l6 6-6 6',
    check: 'M5 12l5 5 9-10',
    x: 'M18 6 6 18M6 6l12 12',
    search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
    grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    send: 'M5 12h14M13 6l6 6-6 6',
    mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3M8 21h8',
    trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
    edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
    trend: 'M3 17l6-6 4 4 8-8M14 7h7v7',
    wallet: 'M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2zM16 14.5h.01',
    clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
    download: 'M12 4v11M7 10l5 5 5-5M4 20h16',
    repeat: 'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3',
    file: 'M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 17h6',
    upload: 'M12 20V9M7 14l5-5 5 5M4 4h16',
    swap: 'M7 4 3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7',
    heart: 'M12 20.5S3.5 15.6 3.5 9.4A4.6 4.6 0 0 1 12 6.9a4.6 4.6 0 0 1 8.5 2.5c0 6.2-8.5 11.1-8.5 11.1z',
    radar: 'M12 12l6-6M12 21a9 9 0 1 1 9-9M12 17a5 5 0 1 1 5-5M12 12h.01',
    copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
    clip: 'M20 11.5 12 19.5a5 5 0 0 1-7-7l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7L9.7 17a1.7 1.7 0 0 1-2.4-2.4L15 7',
    sliders: 'M4 6h9M17 6h3M4 12h3M11 12h9M4 18h9M17 18h3M15 4v4M9 10v4M15 16v4',
    undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
    lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
    keyb: 'M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M8 14h8'
  };
  J.svg = (nome, size, w) => `<svg width="${size || 20}" height="${size || 20}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w || 1.75}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${J.ICON[nome] || nome}"/></svg>`;
})(window.J);
