/* ==========================================================================
   EXTRATO CLARO — leitura direta do extrato de comissão (.csv), sem passar pelo Validador.
   Funções puras (testadas em node). Usadas por: shell.js (importar e gravar) e, via parent.ExtratoNucleo, nada mais.
   Só entram as linhas com VALIDO_COMISSAO = t (o que a Claro de fato aplicou: vendas pagas, serviços, estornos DEBITADOS
   e devoluções de estorno). Linhas "f" (a debitar, glosadas, pendentes) ficam de fora de propósito.

   Linha compacta (detalhe, uma por linha do extrato):
     [0 dataVenda, 1 ntc, 2 tipoOperacao, 3 plano, 4 codMobile, 5 mês AAAA-MM, 6 valor, 7 arquivo, 8 franquia,
      9 quinzena, 10 classificação, 11 fator, 12 dataEstorno, 13 assinatura (hash da linha inteira, evita contar duas vezes)]
   Linha agregada (cubo, o que o painel lê):
     [0 mês, 1 codMobile, 2 indicador, 3 multi(0/1), 4 grupo, 5 classificação, 6 qtd, 7 valor, 8 valorSelect, 9 valorPrime, 10 franquia]
   grupo: ATIV | MIGR | INST | UPG | SEG | TROCAAP | SIM | PORT | DEVEQ | CONT | OUTRO | EST:<motivo> | DEVOL
   indicador: CONTROLE | POS | BL | TV | SERV | PRE | OUT
   ========================================================================== */
(function () {
const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
const r2 = v => Math.round(v * 100) / 100;

function parseCSV(txt, sep) {
  sep = sep || ';'; const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (q) { if (c === '"') { if (txt[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === sep) { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
    else if (c !== '\r') cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
const num = v => { let s = String(v == null ? '' : v).trim(); if (!s) return 0; if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.'); const n = parseFloat(s); return isFinite(n) ? n : 0; };
const numF = v => { let s = String(v == null ? '' : v).trim(); if (s[0] === ',' || s[0] === '.') s = '0' + s; return num(s); };   // fator ",7" = 0,7

/* ---------- tabela de fatores (Manual de Remuneração AA, Anexo I) — [Elite, Prime, Select, Starter] ---------- */
const CLS = ['ELITE', 'PRIME', 'SELECT', 'STARTER'];
const FATORES = [
  { k: 'single', f: [2.8, 2.7, 2.4, 1.9] }, { k: 'multiMovel', f: [4.4, 4.1, 3.6, 3.0] }, { k: 'multiResid', f: [4.5, 4.2, 3.7, 3.1] },
  { k: 'upgrade', f: [3.8, 3.8, 3.5, 3.3], min: 20 }, { k: 'seguro', f: [2.6, 2.6, 2.3, 1.8] },
  { k: 'portab', f: [0.26, 0.25, 0.20, 0.15], min: 15 }, { k: 'fidelTroca', f: [0.90, 0.70, 0.60, 0.50] }, { k: 'pacotes', f: [1.1, 1.0, 0.9, 0.8] }
];
/* valor da linha como se a classificação fosse `alvo`; unitários (fator 0) e fatores fora da tabela não mudam */
function simular(valor, fator, clsReal, alvo) {
  const ci = CLS.indexOf(norm(clsReal)), ti = CLS.indexOf(norm(alvo));
  if (ci < 0 || ti < 0 || ci === ti || !(fator > 0) || valor === 0) return valor;
  const row = FATORES.find(x => Math.abs(x.f[ci] - fator) < 0.006);
  if (!row) return valor;
  const v = valor * row.f[ti] / row.f[ci];
  return r2(valor > 0 && row.min ? Math.max(row.min, v) : v);
}

/* ---------- classificação da linha ---------- */
function motivoEstorno(arq) {
  const a = norm(arq), m = /INAD_(\d)/.exec(a);
  if (/^INAD/.test(a)) return 'Inadimplência' + (m ? ' (' + m[1] + 'ª fatura)' : '');
  if (/^MIGOUT/.test(a)) return 'Migração para pré'; if (/^DOC_GED/.test(a)) return 'Documentação GED irregular';
  if (/CARROSSEL/.test(a)) return 'Carrossel'; if (/30 DIAS|60 DIAS|90 DIAS/.test(a)) return 'Cancelamento no prazo';
  if (/DOWNGRADE/.test(a)) return 'Downgrade em 90 dias'; return 'Outros estornos';
}
function indPorPlano(plano, arq) {
  const p = norm(plano), a = norm(arq);
  if (/CONTROLE/.test(p)) return 'CONTROLE';
  if (/VIRTUA|BANDA|FIBRA|NET |MBPS|\d+ ?MB\b/.test(p) || /_UR$/.test(a)) return 'BL';
  if (/(^| )TV( |$)/.test(p)) return 'TV';
  if (/POS|CONTA|DEP/.test(p)) return 'POS';
  return 'OUT';
}
const MULTI_F = [4.4, 4.1, 3.6, 3.0, 4.5, 4.2, 3.7, 3.1];
/* devolve { ind, grp, multi, venda } (venda = conta como plano vendido) */
function classificar(tipoOp, arq, plano, fator) {
  const t = norm(tipoOp), a = norm(arq);
  const multi = (/ - CM$/.test(a) || MULTI_F.some(x => Math.abs(x - fator) < 0.006)) ? 1 : 0;
  if (/^ESTORNO/.test(t)) return { ind: indPorPlano(plano, a), grp: 'EST:' + motivoEstorno(a), multi, venda: 0 };
  if (/^DEVOLUCAO EST/.test(t)) return { ind: indPorPlano(plano, a), grp: 'DEVOL', multi, venda: 0 };
  const ativ = /^ATIVACAO POS/.test(t) || /^MIGRACAO PRE/.test(t) || /^CONTESTACAO ATIVACOES/.test(t) || t === 'CONTROLE FACIL';
  if (ativ) {
    const ind = /^CONTROLE/.test(a) || t === 'CONTROLE FACIL' ? 'CONTROLE' : 'POS';
    return { ind, grp: /^CONTESTACAO/.test(t) ? 'CONT' : /^MIGRACAO/.test(t) ? 'MIGR' : 'ATIV', multi, venda: 1 };
  }
  if (/^ATIVACAO PRE/.test(t)) return { ind: 'PRE', grp: 'ATIV', multi: 0, venda: 0 };
  if (/BANDA LARGA/.test(t)) return { ind: 'BL', grp: 'INST', multi, venda: 1 };
  if (/(^| )TV( |$)/.test(t)) return { ind: 'TV', grp: 'INST', multi, venda: /^TV$|PAGAR_1/.test(a) ? 1 : 0 };   // PAGAR_2/3 são parcelas da mesma venda
  if (/FONE|AGREGADOS/.test(t)) return { ind: 'OUT', grp: 'OUTRO', multi, venda: 0 };
  if (t === 'MIGRACAO CONTROLE-CONTA' || /TROCA DE PLANO/.test(t)) return { ind: 'SERV', grp: 'UPG', multi: 0, venda: 0 };
  if (/COMISSOES ADICIONAIS/.test(t)) return { ind: 'SERV', grp: 'PORT', multi: 0, venda: 0 };
  if (/DEVOLUCAO DE EQUIPAMENTO/.test(t)) return { ind: 'OUT', grp: 'DEVEQ', multi: 0, venda: 0 };
  if (/^SERVICOS/.test(t)) {
    const grp = /SEGURO/.test(a) ? 'SEG' : /TROCA DE APARELHO/.test(a) ? 'TROCAAP' : /UPGRADE/.test(a) ? 'UPG' : /SIMCARD/.test(a) ? 'SIM' : /PORTAB/.test(a) ? 'PORT' : 'OUTRO';
    return { ind: 'SERV', grp, multi: 0, venda: 0 };
  }
  return { ind: 'OUT', grp: 'OUTRO', multi: 0, venda: 0 };
}

/* ---------- leitura do arquivo ---------- */
const mesDe = v => { const s = String(v || '').trim(); const m = /^(\d{4})(\d{2})$/.exec(s) || /^(\d{4})-(\d{2})/.exec(s); return m ? m[1] + '-' + m[2] : ''; };
const dia = v => String(v || '').slice(0, 10);
/* hash de 53 bits da linha INTEIRA do arquivo: duas linhas só são "a mesma" se forem idênticas em todas as colunas */
function hash53(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) { const ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
function lerExtrato(txt) {
  const M = parseCSV(txt), h = (M[0] || []).map(norm), ix = n => h.indexOf(n);
  const c = { dt: ix('DATA_ATIVACAO'), ntc: ix('NUN_NTC'), tipo: ix('TIPO_OPERACAO'), plano: ix('PLANO'), cod: ix('COD_MOBILE'), mes: ix('MES_REFERENCIA'), vl: ix('VALIDO_COMISSAO'),
    val: ix('VALOR_COMISSAO'), arq: ix('ARQUIVO'), dest: ix('DATA_ESTORNO'), fr: ix('VALOR_FRANQUIA'), q: ix('COD_QUINZENA'), cls: ix('CLASSIFICACAO_PGTO'), fat: ix('VALOR_FATOR') };
  if (c.vl < 0 || c.val < 0 || c.mes < 0) return null;   // não é extrato de comissão
  const out = []; let total = 0, ignoradas = 0;
  for (let i = 1; i < M.length; i++) {
    const r = M[i]; if (r.length < 5) continue; total++;
    if (String(r[c.vl]).trim().toLowerCase() !== 't') { ignoradas++; continue; }
    const mes = mesDe(r[c.mes]); if (!mes) continue;
    out.push([dia(r[c.dt]), String(r[c.ntc] || '').replace(/\D/g, ''), String(r[c.tipo] || '').trim(), String(r[c.plano] || '').trim(), String(r[c.cod] || '').trim(), mes, r2(num(r[c.val])),
      String(r[c.arq] || '').trim(), r2(num(r[c.fr])), String(r[c.q] || '').trim(), norm(r[c.cls]), numF(r[c.fat]), dia(r[c.dest]), hash53(r.join('\u0001'))]);
  }
  return { linhas: out, total, ignoradas };
}

/* ---------- cubo ---------- */
function agregar(linhas) {
  const mp = new Map();
  for (const l of linhas) {
    const cl = classificar(l[2], l[7], l[3], l[11]), cls = l[10], v = l[6];
    const vS = simular(v, l[11], cls, 'SELECT'), vP = simular(v, l[11], cls, 'PRIME');
    const k = [l[5], l[4], cl.ind, cl.multi, cl.grp, cls, cl.venda].join('|');
    let a = mp.get(k); if (!a) { a = [l[5], l[4], cl.ind, cl.multi, cl.grp, cls, 0, 0, 0, 0, 0, cl.venda]; mp.set(k, a); }
    a[6]++; a[7] += v; a[8] += vS; a[9] += vP; a[10] += l[8];
  }
  return [...mp.values()].map(a => [a[0], a[1], a[2], a[3], a[4], a[5], a[6], r2(a[7]), r2(a[8]), r2(a[9]), r2(a[10]), a[11]]);
}
/* chave de repetição: a mesma linha em dois arquivos não conta duas vezes */
const assinatura = l => l[13];
function unir(antigas, novas) {
  const seen = new Set(antigas.map(assinatura)), out = antigas.slice(); let rep = 0;
  for (const l of novas) { const s = assinatura(l); if (seen.has(s)) { rep++; continue; } seen.add(s); out.push(l); }
  return { linhas: out, repetidas: rep };
}
/* nome da loja a partir do código: lojas cujo nome traz "(COD)" */
function rotuloLojas(lojas, cods) {
  const out = {};
  cods.forEach(c => {
    const re = new RegExp('\\(\\s*' + c + '\\s*\\)', 'i');
    const n = lojas.filter(l => re.test(l.nome) || (l.apelidos || []).some(a => re.test(a))).map(l => String(l.nome).replace(/\s*\(.*\)\s*/, '').trim());
    out[c] = n.length ? n.join(' / ') : c;
  });
  return out;
}
/* extrato de comissão em Excel -> texto CSV (mesmo formato do arquivo da Claro: ';' e vírgula decimal; franquia com ponto).
   `m` = matriz (1ª linha = cabeçalho). Devolve null se não for extrato de comissão. Datas em número de série viram AAAA-MM-DD. */
function extratoXlsxParaCsv(m, SSF) {
  const nz = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
  if (!m || !m.length) return null;
  const H = (m[0] || []).map(nz); if (H.indexOf('VALIDO_COMISSAO') < 0 || H.indexOf('VALOR_COMISSAO') < 0) return null;
  const pt = h => /^VALOR_|^FRANQUIA_/.test(h) && !/^VALOR_FRANQUIA$|^FRANQUIA_ANTERIOR$/.test(h);   // decimais com vírgula (franquia fica com ponto)
  const dt = h => /^DATA_|^DAT_/.test(h);
  const esc = v => '"' + String(v).replace(/"/g, '""') + '"';
  const f2 = n => String(Math.round(n * 1e6) / 1e6);
  const linhas = [(m[0] || []).map(esc).join(';')];
  for (let i = 1; i < m.length; i++) {
    const r = m[i]; if (!r || !r.some(c => c != null && c !== '')) continue;
    linhas.push(H.map((h, j) => { let v = r[j]; if (v == null) return esc('');
      if (typeof v === 'number') { if (dt(h) && SSF) { const o = SSF.parse_date_code(v); v = o ? o.y + '-' + ('0' + o.m).slice(-2) + '-' + ('0' + o.d).slice(-2) : ''; } else v = f2(v); }
      v = String(v); if (pt(h) && /^-?\d+(\.\d+)?$/.test(v)) v = v.replace('.', ',');
      else if (typeof r[j] === 'number' && pt(h)) v = v.replace('.', ',');
      return esc(v); }).join(';'));
  }
  return linhas.join('\n');
}
window.ExtratoNucleo = { extratoXlsxParaCsv, lerExtrato, agregar, unir, simular, classificar, rotuloLojas, motivoEstorno, CLS, FATORES, parseCSV };
if (typeof module !== 'undefined') module.exports = window.ExtratoNucleo;
})();
