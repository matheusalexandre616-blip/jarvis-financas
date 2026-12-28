/* Jarvis Finance · exportação em planilha (.xlsx) e relatório em PDF, montados no próprio aparelho, sem biblioteca externa */
'use strict';
(function (J) {
  const utf8 = (s) => new TextEncoder().encode(s);
  const juntar = (partes) => { const out = new Uint8Array(partes.reduce((a, p) => a + p.length, 0)); let i = 0; partes.forEach((p) => { out.set(p, i); i += p.length; }); return out; };

  /* ---- ZIP sem compressão (é o recipiente do .xlsx) ---- */
  const TAB = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  J.crc32 = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = TAB[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const le = (n, bytes) => { const o = new Uint8Array(bytes); for (let i = 0; i < bytes; i++) o[i] = (n >>> (8 * i)) & 0xFF; return o; };
  const zipar = (arqs) => {
    const corpo = [], indice = []; let pos = 0;
    arqs.forEach((a) => {
      const nome = utf8(a.nome), dados = utf8(a.texto);
      /* versão, UTF-8 no nome, sem compressão, hora 0, data 01/01/2020 */
      const comum = juntar([le(20, 2), le(0x0800, 2), le(0, 2), le(0, 2), le(0x5021, 2), le(J.crc32(dados), 4), le(dados.length, 4), le(dados.length, 4), le(nome.length, 2), le(0, 2)]);
      const local = juntar([le(0x04034b50, 4), comum, nome, dados]);
      indice.push(juntar([le(0x02014b50, 4), le(20, 2), comum, le(0, 2), le(0, 2), le(0, 2), le(0, 4), le(pos, 4), nome]));
      corpo.push(local); pos += local.length;
    });
    const dir = juntar(indice);
    return juntar(corpo.concat([dir, le(0x06054b50, 4), le(0, 2), le(0, 2), le(arqs.length, 2), le(arqs.length, 2), le(dir.length, 4), le(pos, 4), le(0, 2)]));
  };

  /* ---- XLSX ---- */
  const xml = (s) => J.esc(String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''));
  const coluna = (i) => (i >= 26 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + i % 26);
  const serial = (d) => Math.round((Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 864e5);
  /* célula: texto, número (dinheiro) ou { d: 'AAAA-MM-DD' } | { n: inteiro } */
  const celula = (v, l, c, cab) => {
    const ref = coluna(c) + (l + 1);
    if (v == null || v === '') return '';
    if (typeof v === 'number') return `<c r="${ref}" s="2"><v>${J.r2(v)}</v></c>`;
    if (v.d) return `<c r="${ref}" s="3"><v>${serial(v.d)}</v></c>`;
    if (v.n != null) return `<c r="${ref}"><v>${v.n}</v></c>`;
    return `<c r="${ref}" t="inlineStr"${cab ? ' s="1"' : ''}><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
  };
  const folha = (a) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${a.larg.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${a.linhas.map((l, i) => `<row r="${i + 1}">${l.map((v, c) => celula(v, i, c, i === 0)).join('')}</row>`).join('')}</sheetData></worksheet>`;

  J.abasPlanilha = (ano) => {
    const D = J.dados, meses = J.anoDados(ano), nomeCat = (c) => (J.CAT[c] || J.CAT.outros).nome, lanc = [];
    meses.forEach((r) => {
      r.rec.forEach((x) => lanc.push([{ d: x.data }, x.fixa ? 'Receita fixa' : 'Receita', x.desc, x.tipo, x.pag || '', x.valor, x.recebido, x.recebido >= x.valor ? 'Recebido' : 'Pendente']));
      r.desp.forEach((x) => lanc.push([{ d: x.data }, x.origem === 'fixa' ? 'Despesa fixa' : x.origem === 'parcela' ? `Parcela ${x.i}/${x.n}` : 'Despesa variável', x.desc, nomeCat(x.cat), x.pag || '', -x.valor, x.pago ? -x.valor : 0, x.pago ? 'Pago' : 'Pendente']));
    });
    lanc.sort((a, b) => (a[0].d < b[0].d ? -1 : a[0].d > b[0].d ? 1 : 0));
    const abas = [
      { nome: `Resumo ${ano}`, larg: [14, 15, 15, 15, 15, 15, 15], linhas: [['Mês', 'Recebido', 'Fixos', 'Variáveis', 'Parcelas', 'Despesas', 'Saldo']].concat(meses.filter((r) => r.temDados).map((r) => [J.mesNome(r.m), r.totRec, r.totFix, r.totVar, r.totParc, r.totDesp, r.saldo])) },
      { nome: 'Lançamentos', larg: [12, 18, 34, 18, 22, 15, 16, 12], linhas: [['Data', 'Tipo', 'Descrição', 'Categoria', 'Conta / banco', 'Previsto', 'Recebido / pago', 'Status']].concat(lanc) }
    ];
    if (D.parcelas.length) abas.push({ nome: 'Parcelamentos', larg: [34, 22, 15, 10, 15, 16, 16], linhas: [['Compra', 'Cartão / conta', 'Total', 'Parcelas', 'Valor da parcela', 'Começa', 'Termina']].concat(D.parcelas.map((p) => [p.desc, p.pag || '', p.total, { n: p.n }, J.valorParcela(p, p.n), J.nomeMes(p.inicio), J.nomeMes(J.addMeses(p.inicio, p.n - 1))])) });
    if (D.metas.length) abas.push({ nome: 'Metas', larg: [30, 15, 15, 15, 18, 18], linhas: [['Meta', 'Alvo', 'Guardado', 'Falta', 'Prazo', 'Guardar por mês']].concat(D.metas.map((g) => { const p = J.planoMeta(g); return [g.nome, g.alvo, g.guardado, p.falta, g.prazo ? J.nomeMes(g.prazo) : '', p.porMes || '']; })) });
    return abas;
  };
  J.montarXLSX = (abas) => {
    const cab = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', T = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
    return zipar([
      { nome: '[Content_Types].xml', texto: `${cab}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${T}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${T}.styles+xml"/>${abas.map((a, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${T}.worksheet+xml"/>`).join('')}</Types>` },
      { nome: '_rels/.rels', texto: `${cab}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
      { nome: 'xl/workbook.xml', texto: `${cab}<workbook xmlns="${M}" xmlns:r="${R}"><sheets>${abas.map((a, i) => `<sheet name="${xml(a.nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>` },
      { nome: 'xl/_rels/workbook.xml.rels', texto: `${cab}<Relationships xmlns="${P}/relationships">${abas.map((a, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${abas.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>` },
      { nome: 'xl/styles.xml', texto: `${cab}<styleSheet xmlns="${M}"><numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;R$&quot;\\ #,##0.00;\\-&quot;R$&quot;\\ #,##0.00"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFD1FAE5"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>` }
    ].concat(abas.map((a, i) => ({ nome: `xl/worksheets/sheet${i + 1}.xml`, texto: folha(a) }))));
  };

  /* ---- PDF: A4, fonte Helvetica do próprio leitor ---- */
  const LARG = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  const ESP = { '–': 150, '—': 151, '•': 149, '…': 133, '“': 147, '”': 148, '‘': 145, '’': 146, '−': 45, '€': 128, '\u202f': 32, '\u00a0': 32 };
  const limpar = (s) => Array.from(String(s).normalize('NFC')).map((ch) => { const c = ESP[ch] || ch.codePointAt(0); return c >= 32 && c < 256 ? c : 63; });
  const largura = (s, tam) => limpar(s).reduce((a, c) => { if (c > 126) c = String.fromCharCode(c).normalize('NFD').charCodeAt(0); return a + (LARG[c - 32] || 556); }, 0) * tam / 1000;
  const cortar = (s, tam, max) => { s = String(s); if (largura(s, tam) <= max) return s; while (s && largura(s + '…', tam) > max) s = s.slice(0, -1); return s + '…'; };
  const literal = (s) => limpar(s).map((c) => (c === 40 || c === 41 || c === 92 ? '\\' + String.fromCharCode(c) : c > 126 ? '\\' + c.toString(8).padStart(3, '0') : String.fromCharCode(c))).join('');

  const novoPDF = (rodape) => {
    const W = 595, H = 842, M = 44, pags = []; let cur = null, y = 0;
    const cor = (c) => c.map((x) => (x / 255).toFixed(3)).join(' ');
    const P = { W, M, util: W - 2 * M };
    P.nova = () => { cur = []; pags.push(cur); y = H - M; };
    P.espaco = (h) => { if (y - h < M + 20) P.nova(); };
    P.desce = (h) => { y -= h; };
    P.texto = (s, x, tam, op) => { op = op || {}; const w = op.dir ? largura(s, tam) * (op.b ? 1.06 : 1) : 0; cur.push(`BT /${op.b ? 'F2' : 'F1'} ${tam} Tf ${cor(op.cor || [15, 23, 42])} rg ${(x - w).toFixed(2)} ${y.toFixed(2)} Td (${literal(s)}) Tj ET`); };
    P.ret = (x, dy, w, h, c) => cur.push(`${cor(c)} rg ${x.toFixed(2)} ${(y + dy).toFixed(2)} ${Math.max(0, w).toFixed(2)} ${h} re f`);
    P.titulo = (s) => { P.espaco(70); P.desce(26); P.texto(s, M, 13, { b: true }); P.desce(6); P.ret(M, 0, P.util, 0.8, [16, 185, 129]); P.desce(14); };
    P.nota = (s) => { P.espaco(14); P.texto(cortar(s, 8.5, P.util), M, 8.5, { cor: [107, 114, 128] }); P.desce(14); };
    /* colunas: [título, largura, alinhar à direita] */
    P.tabela = (cols, linhas) => {
      const cab = () => { let x = M; cols.forEach((c) => { P.texto(c[0], c[2] ? x + c[1] - 4 : x, 8, { b: true, dir: c[2], cor: [71, 84, 103] }); x += c[1]; }); P.desce(5); P.ret(M, 0, P.util, 0.5, [209, 213, 219]); P.desce(12); };
      P.espaco(40); cab();
      linhas.forEach((l) => {
        if (y - 14 < M + 20) { P.nova(); P.desce(10); cab(); }
        let x = M; cols.forEach((c, i) => { P.texto(cortar(l[i] == null ? '' : l[i], 9, c[1] - 8), c[2] ? x + c[1] - 4 : x, 9, { dir: c[2], b: l.forte }); x += c[1]; }); P.desce(14);
      });
    };
    P.fim = () => {
      const objs = [], n = pags.length;
      objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
      objs[2] = `<< /Type /Pages /Count ${n} /Kids [${pags.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] >>`;
      objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
      objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
      pags.forEach((p, i) => {
        cur = p; y = 26; P.texto(rodape, M, 8, { cor: [107, 114, 128] }); P.texto(`Página ${i + 1} de ${n}`, W - M, 8, { dir: true, cor: [107, 114, 128] });
        const s = p.join('\n');
        objs[5 + i * 2] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`;
        objs[6 + i * 2] = `<< /Length ${s.length} >>\nstream\n${s}\nendstream`;
      });
      let out = '%PDF-1.4\n'; const pos = [];
      for (let i = 1; i < objs.length; i++) { pos[i] = out.length; out += `${i} 0 obj\n${objs[i]}\nendobj\n`; }
      const x = out.length;
      out += `xref\n0 ${objs.length}\n0000000000 65535 f \n${pos.slice(1).map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
      return utf8(out); /* só ASCII: os acentos vão como escape octal */
    };
    P.nova();
    return P;
  };

  /* Relatório do mês. Mostra os valores mesmo no modo discreto, porque foi pedido por você. */
  J.montarPDF = (m) => {
    const k = J.doMes(m), D = J.dados, R = J.fmtReal, P = novoPDF(`Jarvis Finance · gerado em ${J.dia(J.HOJE)}/${J.HOJE.slice(0, 4)}`), M = P.M;
    P.desce(12); P.texto(`Relatório de ${J.nomeMes(m).toLowerCase()}`, M, 20, { b: true }); P.desce(16);
    P.texto(D.config.nome ? `Jarvis Finance · ${D.config.nome}` : 'Jarvis Finance', M, 10, { cor: [107, 114, 128] }); P.desce(8);
    P.titulo('Resumo');
    const linhas = [['Recebido', R(k.totRec)], ['Gastos fixos', R(k.totFix)], ['Gastos variáveis', R(k.totVar)], ['Parcelas', R(k.totParc)], ['Total de despesas', R(k.totDesp)], ['Saldo do mês (recebido - despesas)', R(k.saldo)]];
    if (k.aReceber) linhas.push(['Ainda a receber', R(k.aReceber)]); if (k.totPend) linhas.push(['Ainda a pagar (já incluído nas despesas)', R(k.totPend)]);
    linhas[5].forte = linhas[4].forte = true;
    P.tabela([['Item', 340], ['Valor', P.util - 340, true]], linhas);

    const cats = J.porCategoria(k.desp);
    if (cats.length) {
      P.titulo('Despesas por categoria');
      P.tabela([['Categoria', 180], ['Valor', 110, true], ['% do total', 80, true], ['Limite', 137, true]], cats.map((r) => [r.c.nome, R(r.total), J.pct(r.pct), r.orc ? `${Math.round(r.uso * 100)}% de ${R(r.orc)}` : 'sem limite']));
    }
    const cmpv = J.comparativo(m);
    if (cmpv.ok) {
      P.titulo(`Comparação com ${J.nomeMes(cmpv.ant.m).toLowerCase()}`);
      P.tabela([['Item', 180], [J.mesNome(cmpv.ant.m), 109, true], [J.mesNome(m), 109, true], ['Diferença', 109, true]], cmpv.linhas.map((l) => [l.rot, R(l.antes), R(l.atual), (l.dif > 0 ? '+' : '') + R(l.dif)]));
      if (cmpv.andamento) P.nota('O mês ainda está em andamento: os números podem mudar.');
    }
    if (D.metas.length) {
      P.titulo('Metas');
      P.tabela([['Meta', 180], ['Guardado', 100, true], ['Alvo', 100, true], ['Guardar por mês', 127, true]], D.metas.map((g) => { const p = J.planoMeta(g); return [g.nome, R(g.guardado), R(g.alvo), p.atingida ? 'Meta batida' : p.vencida ? 'Prazo passou' : p.porMes ? R(p.porMes) : 'sem prazo']; }));
    }
    const prox = J.compromissos(J.addMeses(m, 1), 6).filter((c) => c.total > 0);
    if (prox.length) {
      P.titulo('Já comprometido nos próximos meses');
      P.tabela([['Mês', 180], ['Parcelas', 109, true], ['Fixos no cartão', 109, true], ['Total', 109, true]], prox.map((c) => [J.nomeMes(c.m), R(c.parcelas), R(c.fixCartao), R(c.total)]));
    }
    P.titulo('Lançamentos');
    const movs = k.rec.map((r) => [r.data, r.desc, r.tipo, r.pag || '', R(r.recebido), r.recebido >= r.valor ? 'Recebido' : 'Pendente']).concat(k.desp.map((d) => [d.data, d.desc + (d.parcela ? ` (${d.i}/${d.n})` : ''), (J.CAT[d.cat] || J.CAT.outros).nome, d.pag || '', '-' + R(d.valor), d.pago ? 'Pago' : 'Pendente'])).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    if (movs.length) P.tabela([['Data', 42], ['Descrição', 155], ['Categoria', 85], ['Conta', 90], ['Valor', 80, true], ['Status', 55, true]], movs.map((l) => [J.dia(l[0])].concat(l.slice(1))));
    else P.nota('Nenhum lançamento neste mês.');
    return P.fim();
  };

  /* ---- Relatório genérico (o mesmo da tela): PDF, Excel e CSV com os valores reais ---- */
  const cel = (v, tipo) => (v == null || v === '' ? '' : tipo === 'm' ? J.fmtReal(v) : tipo === 'd' ? `${J.dia(v)}/${v.slice(0, 4)}` : tipo === 'p' ? J.pct(v) : String(v));
  J.textoCelula = cel;
  J.relatorioPDF = (r) => {
    const P = novoPDF(`Jarvis Finance · gerado em ${J.dia(J.HOJE)}/${J.HOJE.slice(0, 4)}`);
    P.desce(12); P.texto(r.titulo, P.M, 20, { b: true }); P.desce(16); P.texto(`${r.periodo}${J.dados.config.nome ? ` · ${J.dados.config.nome}` : ''}${r.filtro ? ` · ${r.filtro}` : ''}`, P.M, 10, { cor: [107, 114, 128] }); P.desce(8);
    if (r.kpis.length) { P.titulo('Indicadores'); P.tabela([['Item', 340], ['Valor', P.util - 340, true]], r.kpis.map((k) => [k[0], typeof k[1] === 'number' ? J.fmtReal(k[1]) : k[1]])); }
    P.titulo('Detalhes'); const pesos = r.cols.map((c) => ({ t: 2.4, m: 1.4, d: 1, p: 0.8, n: 0.8 }[c[1]])), tot = pesos.reduce((a, b) => a + b, 0);
    if (r.linhas.length) P.tabela(r.cols.map((c, i) => [c[0], P.util * pesos[i] / tot, c[1] !== 't' && c[1] !== 'd']), r.linhas.map((l) => l.map((v, i) => cel(v, r.cols[i][1])))); else P.nota('Nenhum dado no período.');
    if (r.nota) P.nota(r.nota); return P.fim();
  };
  J.relatorioXLSX = (r) => J.montarXLSX([{ nome: 'Relatório', larg: r.cols.map((c) => (c[1] === 't' ? 32 : 16)), linhas: [r.cols.map((c) => c[0])].concat(r.linhas.map((l) => l.map((v, i) => (v == null || v === '' ? '' : r.cols[i][1] === 'd' ? { d: v } : r.cols[i][1] === 'n' ? { n: v } : r.cols[i][1] === 'p' ? J.pct(v) : v)))) }, { nome: 'Indicadores', larg: [38, 20], linhas: [['Item', 'Valor'], ['Período', r.periodo]].concat(r.kpis.map((k) => [k[0], k[1]])) }]);
  /* Texto que começa com = + - @ viraria fórmula na planilha: sai com um apóstrofo na frente */
  const csvTxt = (v) => { v = String(v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[";\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
  J.montarCSV = (cols, linhas) => '\ufeff' + [cols.map((c) => csvTxt(c[0]))].concat(linhas.map((l) => l.map((v, i) => (v == null || v === '' ? '' : cols[i][1] === 'm' ? v.toFixed(2).replace('.', ',') : cols[i][1] === 'p' ? (Math.round(v * 10) / 10).toString().replace('.', ',') : cols[i][1] === 'd' ? `${J.dia(v)}/${v.slice(0, 4)}` : csvTxt(v))))).map((l) => l.join(';')).join('\r\n');
  J.exportarRelatorio = (r, f) => {
    const nome = `jarvis-${J.semAcento(r.titulo).replace(/[^a-z0-9]+/g, '-')}-${r.de}-a-${r.ate}.${f}`, ok = (p) => p.then((x) => { if (x) J.toast(`${f === 'pdf' ? 'PDF' : f === 'csv' ? 'CSV' : 'Planilha'} pronta.`.replace('PDF pronta', 'PDF pronto').replace('CSV pronta', 'CSV pronto')); return false; });
    return ok(f === 'pdf' ? J.baixar(nome, J.relatorioPDF(r), 'application/pdf') : f === 'csv' ? J.baixar(nome, J.montarCSV(r.cols, r.linhas), 'text/csv;charset=utf-8') : J.baixar(nome, J.relatorioXLSX(r), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'));
  };

  /* ---- Entrega do arquivo: no iPhone abre a folha de compartilhar (Salvar em Arquivos, WhatsApp, e-mail); no resto, baixa ---- */
  const toque = () => J.vozIOS || J.vozAndroid;
  J.baixar = (nome, conteudo, tipo) => {
    const limpo = tipo.split(';')[0];
    if (toque() && navigator.canShare && typeof File !== 'undefined') {
      const arq = new File([conteudo], nome, { type: limpo });
      if (navigator.canShare({ files: [arq] })) {
        return navigator.share({ files: [arq] }).then(() => true).catch((e) => (e && e.name === 'AbortError' ? false : J.baixarDireto(nome, conteudo, tipo)));
      }
    }
    return Promise.resolve(J.baixarDireto(nome, conteudo, tipo));
  };
  J.baixarDireto = (nome, conteudo, tipo) => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo })); a.download = nome;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    return true;
  };
  const avisar = (txt) => (ok) => { if (ok) J.toast(txt); };
  J.baixarXLSX = () => { const ano = J.ui.mes.slice(0, 4); return J.baixar(`jarvis-${ano}.xlsx`, J.montarXLSX(J.abasPlanilha(ano)), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').then(avisar('Planilha pronta.')); };
  J.baixarPDF = () => J.baixar(`jarvis-${J.ui.mes}.pdf`, J.montarPDF(J.ui.mes), 'application/pdf').then(avisar('Relatório em PDF pronto.'));
})(window.J);
