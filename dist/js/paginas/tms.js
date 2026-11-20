// TMS Mark Solution (ADR-019): demonstração interativa do sistema sobre a rede fictícia da Aurora Log.
// Dados gerados aqui com semente fixa; "hoje" é a data de referência do config (nunca a data do sistema).
// Pessoas e veículos só por código (MT0001, VE001), sem nomes nem documentos.

(function (Aurora) {
'use strict';

const { montar_rodape, montar_topo } = Aurora.componentes;
const { carregar_bases, carregar_config } = Aurora.dados;
const { iniciar_tema } = Aurora.tema;

montar_topo(document.getElementById('topo'), { atual: 'tms', prefixo_paginas: '', prefixo_inicio: '../' });
let render_atual = null; // redesenha a demo quando o tema muda (cores dos gráficos)
iniciar_tema(() => { if (render_atual) render_atual(); });

// ------------------------------------------------------------------ utilidades
function el(tag, attrs = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'texto') e.textContent = v; else if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
  }
  for (const f of filhos.flat()) if (f !== null && f !== undefined && f !== false) e.append(f instanceof Node ? f : String(f));
  return e;
}
const NS = 'http://www.w3.org/2000/svg';
function sv(tag, attrs = {}, ...filhos) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined) e.setAttribute(k, v);
  for (const f of filhos.flat()) if (f) e.append(typeof f === 'string' ? document.createTextNode(f) : f);
  return e;
}
function mulberry32(a) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const rnd = mulberry32(20261031);
const sorteio = (lista) => lista[Math.floor(rnd() * lista.length)];
// formatação pt-BR do próprio site (formato.js): contagens inteiras, percentuais com 1 casa, valores em R$
const { numero, pct, moeda_curta } = Aurora.formato;
const fmt_n = { format: (v) => numero(v, 0) };
const fmt_r = { format: (v) => `R$ ${numero(v, 2)}` };
const curto = (v) => moeda_curta(v).replace('R$ ', '');
const fmt_p = (x) => pct(x * 100, 1);
const DIA = 86400000;
const somar = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const com_hora = (d, hhmm, mais = 0) => { const [h, m] = hhmm.split(':').map(Number); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + mais, h, m); };
const data_br = (d) => d.toLocaleDateString('pt-BR');
const hora_br = (d) => (d ? d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
const dia_iso = (d) => ((d.getDay() + 6) % 7) + 1;
const mesmo_dia = (a, b) => a.getTime() === b.getTime();
const de_iso = (s) => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
const ler_data_br = (s) => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(s).trim());
  if (!m) return null;
  const d = new Date(+m[3], +m[2] - 1, +m[1]);
  return d.getDate() === +m[1] && d.getMonth() === +m[2] - 1 ? d : null;
};
const iso_local = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// ------------------------------------------------------------------ cenário (preenchido depois de carregar o config)
let HOJE, AGORA, UNID = {}, CLIENTES = [];
const FORNECEDORES = ['Transportadora FN01', 'Transportadora FN02', 'Transportadora FN03', 'Transportadora FN04', 'Transportadora FN05', 'Agregado FN06'];
const ROTAS = [
  { codigo: 'LH-SPO-CWB', pontos: [['SPO', '22:00', 0], ['CWB', '05:00', 1]], km: 410, freq: [1, 2, 3, 4, 5], forn: 0, tarifa: 2850, pedagio: 118.4 },
  { codigo: 'LH-SPO-BHZ', pontos: [['SPO', '21:00', 0], ['BHZ', '06:00', 1]], km: 586, freq: [1, 3, 5], forn: 1, tarifa: 3600, pedagio: 96.7 },
  { codigo: 'LH-SPO-POA', pontos: [['SPO', '20:00', 0], ['CWB', '03:00', 1], ['POA', '16:00', 1]], km: 1120, freq: [2, 4], forn: 4, tarifa: 9800, pedagio: 211.9 },
  { codigo: 'LH-SPO-RJO', pontos: [['SPO', '23:00', 0], ['RJO', '06:00', 1]], km: 430, freq: [1, 2, 3, 4, 5], forn: 2, tarifa: 2950, pedagio: 104.2 },
  { codigo: 'LH-BSB-GYN', pontos: [['BSB', '06:00', 0], ['GYN', '09:30', 0]], km: 209, freq: [1, 3, 5], forn: 3, tarifa: 1640, pedagio: 0 },
  { codigo: 'LH-SPO-BSB', pontos: [['SPO', '19:00', 0], ['BSB', '11:00', 1]], km: 1015, freq: [2, 5], forn: 0, tarifa: 7300, pedagio: 152.3 },
  { codigo: 'LH-REC-FOR', pontos: [['REC', '18:00', 0], ['FOR', '05:00', 1]], km: 800, freq: [1, 4], forn: 3, tarifa: 5200, pedagio: 0 },
  { codigo: 'LH-SPO-FLN', pontos: [['SPO', '20:30', 0], ['FLN', '07:30', 1]], km: 705, freq: [], forn: null, tarifa: null, pedagio: 0 },
];
const ROTAS_COLETA = [{ codigo: 'COL-SPO-PC01', forn: 5 }, { codigo: 'COL-CPQ-PC02', forn: 5 }, { codigo: 'COL-RJO-PC03', forn: 3 }];
const MOTORISTAS = Array.from({ length: 18 }, (_, i) => `MT${String(i + 1).padStart(4, '0')}`);
const VEICULOS = Array.from({ length: 16 }, (_, i) => `VE${String(i + 1).padStart(3, '0')}`);
const LH = [];
const COLETAS = [];
let numero_lh = 500001;

function gerar_cenario(config, bases) {
  HOJE = de_iso(config.data_referencia);
  AGORA = com_hora(HOJE, '18:00');
  bases.dim_unidades.forEach((u) => { UNID[u.unidade_id] = u.nome; });
  CLIENTES = bases.dim_clientes.slice(0, 10).map((c) => `${c.cliente_id} · ${c.nome}`);
  let sm = 5060001;
  for (let d = de_iso(config.data_inicio); d <= somar(HOJE, 7); d = somar(d, 1)) {
    for (const r of ROTAS) {
      if (!r.freq.includes(dia_iso(d))) continue;
      const pts = r.pontos.map(([un, h, mais]) => ({ un, prog: com_hora(d, h, mais) }));
      const saida_prog = pts[0].prog;
      const chegada_prog = pts[pts.length - 1].prog;
      let status = 'programada', saida_real = null, chegada_real = null;
      const atraso_saida = rnd() < 0.72 ? Math.round(rnd() * 17 - 5) : Math.round(16 + rnd() * 80);
      const atraso_cheg = rnd() < 0.55 ? Math.round(rnd() * 25 - 10) : Math.round(16 + rnd() * 150);
      if (rnd() < 0.04 && saida_prog < AGORA) status = 'cancelada';
      else if (saida_prog.getTime() + atraso_saida * 60000 <= AGORA.getTime()) {
        saida_real = new Date(saida_prog.getTime() + atraso_saida * 60000);
        const cheg = new Date(chegada_prog.getTime() + atraso_cheg * 60000);
        if (cheg <= AGORA) { status = 'concluida'; chegada_real = cheg; } else status = 'em transito';
      }
      const adicionais = [];
      if (status !== 'cancelada') {
        if (r.pedagio) adicionais.push(['pedagio', r.pedagio]);
        if (rnd() < 0.12) adicionais.push(['diaria', 180]);
        if (rnd() < 0.08) adicionais.push(['ajudante', 150]);
        if (rnd() < 0.05) adicionais.push(['parada_extra', 220]);
      }
      LH.push({ numero: numero_lh++, sm: d < somar(HOJE, -1) || rnd() < 0.5 ? sm++ : null, rota: r.codigo, data: d, forn: FORNECEDORES[r.forn],
        motorista: sorteio(MOTORISTAS), veiculo: sorteio(VEICULOS), saida_prog, saida_real, chegada_prog, chegada_real, status,
        base: status === 'cancelada' ? null : r.tarifa, adicionais });
    }
  }
  let sm_col = 8100001;
  for (let d = de_iso(config.data_inicio); d <= somar(HOJE, 3); d = somar(d, 1)) {
    const n = 3 + Math.floor(rnd() * 6);
    for (let i = 0; i < n; i += 1) {
      const rc = sorteio(ROTAS_COLETA);
      const saida = com_hora(d, `0${6 + Math.floor(rnd() * 3)}:${String(Math.floor(rnd() * 6) * 10).padStart(2, '0')}`);
      let status = 'planejada', chegada = null, saida_real = null;
      if (d < HOJE) { const x = rnd(); status = x < 0.86 ? 'finalizada' : x < 0.93 ? 'pendente' : 'em andamento'; }
      else if (mesmo_dia(d, HOJE)) status = rnd() < 0.7 ? 'em andamento' : 'finalizada';
      if (status === 'finalizada' || status === 'em andamento') saida_real = saida;
      if (status === 'finalizada') {
        chegada = new Date(saida.getTime() + (180 + rnd() * 240) * 60000);
        if (chegada > AGORA) { status = 'em andamento'; chegada = null; }
      }
      COLETAS.push({ sm: rnd() < 0.85 ? sm_col++ : null, data: d, rota: rc.codigo, forn: FORNECEDORES[rc.forn], cliente: sorteio(CLIENTES),
        motorista: sorteio(MOTORISTAS), status, saida: saida_real, chegada, peso: Math.round(150 + rnd() * 4800) });
    }
  }
  COLETAS.reverse();
}

// ------------------------------------------------------------------ estado e regras
const estado = { tela: 'dashboard', perfil: 'adm', filtro: { dias: 30, forn: '', rota: '' }, destaque: null,
  col_filtro: { status: '', forn: '', busca: '' }, lh_filtro: { status: '', rota: '', forn: '' }, limite_col: 25, limite_lh: 25 };
const PODE = { adm: ['incluir', 'importar'], transporte: ['incluir'], consulta: [] };
const pode = (acao) => PODE[estado.perfil].includes(acao);
const ROT_LH = { programada: ['Programado', 'tms-neutra'], 'em transito': ['Em trânsito', 'tms-alerta'], concluida: ['Concluído', 'tms-ok'], cancelada: ['Cancelado', 'tms-critico'] };
const ROT_COL = { planejada: ['Planejada', 'tms-neutra'], 'em andamento': ['Em andamento', 'tms-alerta'], finalizada: ['Finalizada', 'tms-ok'], pendente: ['Pendente', 'tms-critico'] };
const pilula = ([t, c]) => el('span', { class: `tms-pilula ${c}`, texto: t });
const valor_lh = (v) => (v.base === null ? null : v.base + v.adicionais.reduce((s, [, x]) => s + x, 0));
const atrasado = (v) => (v.status === 'concluida' && v.chegada_real - v.chegada_prog > 15 * 60000) || (v.status === 'em transito' && AGORA - v.chegada_prog > 15 * 60000);

// ------------------------------------------------------------------ indicadores (mesmas definições do sistema)
function recorte(ini, fim) {
  const f = estado.filtro;
  const lh = LH.filter((v) => v.data >= ini && v.data <= fim && (!f.forn || v.forn === f.forn) && (!f.rota || v.rota === f.rota));
  const col = COLETAS.filter((c) => c.data >= ini && c.data <= fim && (!f.forn || c.forn === f.forn) && (!f.rota || c.rota === f.rota));
  return { lh, col };
}
function planejados(ini, fim) {
  let n = 0;
  for (let d = ini; d <= fim; d = somar(d, 1)) {
    for (const r of ROTAS) {
      if (!r.freq.includes(dia_iso(d))) continue;
      if (estado.filtro.rota && r.codigo !== estado.filtro.rota) continue;
      if (estado.filtro.forn && FORNECEDORES[r.forn] !== estado.filtro.forn) continue;
      n += 1;
    }
  }
  return n;
}
function indicadores(ini, fim) {
  const { lh, col } = recorte(ini, fim);
  const nao_canc = lh.filter((v) => v.status !== 'cancelada');
  const com_saida = nao_canc.filter((v) => v.saida_real);
  const com_valor = nao_canc.filter((v) => valor_lh(v) !== null);
  const custo = com_valor.reduce((s, v) => s + valor_lh(v), 0);
  const plan = planejados(ini, fim);
  const conc = lh.filter((v) => v.status === 'concluida').length;
  const abertas = col.filter((c) => !c.chegada);
  const fin = col.filter((c) => c.status === 'finalizada').length;
  return {
    K16: { v: nao_canc.length, d: `${conc} concluídos` },
    K04: { v: abertas.length, d: 'coletas sem retorno à matriz' },
    K08: { v: abertas.filter((c) => c.saida && AGORA - c.saida > DIA).length, d: 'saíram há mais de 24 h' },
    K12: { v: plan ? conc / plan : 0, f: 'pct', d: `${conc} de ${plan} planejados` },
    K01: { v: col.length, d: `${fmt_n.format(col.reduce((s, c) => s + c.peso, 0))} kg` },
    K03: { v: col.length ? fin / col.length : 0, f: 'pct', d: `${fin} finalizadas` },
    K10: { v: com_saida.length ? com_saida.filter((v) => v.saida_real - v.saida_prog <= 15 * 60000).length / com_saida.length : 0, f: 'pct',
      d: 'saída até 15 min do programado' },
    K14: { v: com_valor.length ? custo / com_valor.length : 0, f: 'moeda', d: `${com_valor.length} line-haul com valor` },
    lh, col,
  };
}
const CARTOES = [['K16', 'Total de line-haul', true], ['K04', 'Coletas em aberto', true], ['K08', 'Atraso 24h+', true], ['K12', 'Aderência à malha', true],
  ['K01', 'Total de coletas'], ['K03', '% concluídas'], ['K10', 'Pontualidade de saída'], ['K14', 'Custo por line-haul']];
const fmt_k = (x) => (x.f === 'pct' ? fmt_p(x.v) : x.f === 'moeda' ? fmt_r.format(x.v) : fmt_n.format(x.v));
function variacao(a, b, f) {
  if (f === 'pct') { const pp = (a - b) * 100; return `${pp >= 0 ? '+' : ''}${numero(pp, 1)} p.p. vs. período anterior`; }
  if (!b) return 'sem base no período anterior';
  const p = ((a - b) / b) * 100;
  return `${p >= 0 ? '+' : ''}${numero(p, 1)}% vs. período anterior`;
}

// ------------------------------------------------------------------ gráficos em SVG (cores pelos tokens --serie-*)
function escala(max) {
  if (!(max > 0)) return { topo: 1, passo: 0.25 };
  const bruto = max / 4, pot = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * pot).find((p) => p >= bruto);
  return { topo: Math.ceil(max / passo - 1e-9) * passo, passo };
}
function cartao_grafico(titulo, legenda) {
  const dica = el('div', { class: 'tms-dica', hidden: true });
  const c = el('div', { class: 'tms-cartao tms-grafico' }, el('h4', { texto: titulo }),
    legenda ? el('div', { class: 'tms-legenda' }, legenda.map(([s, t]) => el('span', {}, el('span', { class: `tms-amostra ${s}` }), t))) : null, dica);
  const mostrar = (ev, linhas) => {
    dica.replaceChildren(...linhas.map((l, i) => (i === 0 ? el('b', { texto: l }) : el('div', { texto: l }))));
    dica.hidden = false;
    const cx = c.getBoundingClientRect();
    dica.style.left = `${Math.min(Math.max(ev.clientX - cx.left + 12, 0), cx.width - 160)}px`;
    dica.style.top = `${Math.max(ev.clientY - cx.top - 10, 0)}px`;
  };
  return { c, mostrar, esconder: () => { dica.hidden = true; } };
}
function grafico_barras(lh) {
  const g = cartao_grafico('Line-haul por fornecedor', [['s3', 'Concluídos'], ['s4', 'Programados e em trânsito']]);
  const mapa = new Map();
  lh.filter((v) => v.status !== 'cancelada').forEach((v) => {
    const x = mapa.get(v.forn) || { forn: v.forn, conc: 0, aberto: 0 };
    if (v.status === 'concluida') x.conc += 1; else x.aberto += 1;
    mapa.set(v.forn, x);
  });
  const itens = [...mapa.values()].map((x) => ({ ...x, total: x.conc + x.aberto })).sort((a, b) => b.total - a.total);
  if (!itens.length) { g.c.append(el('p', { class: 'tms-vazio', texto: 'Nenhum line-haul no recorte.' })); return g.c; }
  const L = 420, linha = 30, H = 16 + itens.length * linha, x0 = 150, x1 = L - 34;
  const { topo } = escala(Math.max(...itens.map((i) => i.total)));
  const px = (v) => ((x1 - x0) * v) / topo;
  const s = sv('svg', { viewBox: `0 0 ${L} ${H}`, class: 'tms-g', role: 'img', 'aria-label': 'Line-haul por fornecedor' });
  s.append(sv('line', { class: 'base', x1: x0, x2: x0, y1: 4, y2: 4 + itens.length * linha }));
  itens.forEach((it, i) => {
    const y = 4 + i * linha + 7, h = linha - 14, wc = px(it.conc), wa = px(it.aberto), gap = wc && wa ? 2 : 0;
    s.append(sv('text', { class: 'rot', x: x0 - 8, y: y + h / 2 + 4, 'text-anchor': 'end' }, it.forn));
    if (wc) s.append(sv('rect', { class: 'b3', x: x0, y, width: wc, height: h, rx: wa ? 0 : 3 }));
    if (wa) s.append(sv('rect', { class: 'b4', x: x0 + wc + gap, y, width: Math.max(wa - gap, 1), height: h, rx: 3 }));
    s.append(sv('text', { class: 'val', x: x0 + wc + wa + 6, y: y + h / 2 + 4 }, fmt_n.format(it.total)));
    const alvo = sv('rect', { class: 'alvo', x: 0, y: 4 + i * linha, width: L, height: linha });
    alvo.addEventListener('mousemove', (e) => g.mostrar(e, [it.forn, `Concluídos: ${it.conc}`, `Programados e em trânsito: ${it.aberto}`]));
    alvo.addEventListener('mouseleave', g.esconder);
    s.append(alvo);
  });
  g.c.append(s);
  return g.c;
}
function grafico_linhas(ini, fim, lh, col) {
  const g = cartao_grafico('Evolução diária', [['s1', 'Coletas'], ['s2', 'Line-haul']]);
  const dias = [];
  for (let d = ini; d <= fim; d = somar(d, 1)) {
    dias.push({ d, c: col.filter((x) => mesmo_dia(x.data, d)).length, l: lh.filter((x) => x.status !== 'cancelada' && mesmo_dia(x.data, d)).length });
  }
  const L = 420, H = 230, x0 = 30, x1 = L - 54, y0 = 10, y1 = H - 26;
  const { topo, passo } = escala(Math.max(1, ...dias.map((x) => Math.max(x.c, x.l))));
  const px = (i) => x0 + ((x1 - x0) * i) / Math.max(dias.length - 1, 1);
  const py = (v) => y1 - ((y1 - y0) * v) / topo;
  const s = sv('svg', { viewBox: `0 0 ${L} ${H}`, class: 'tms-g', role: 'img', 'aria-label': 'Coletas e line-haul por dia' });
  for (let v = 0; v <= topo + 1e-9; v += passo) {
    s.append(sv('line', { class: 'grade', x1: x0, x2: x1, y1: py(v), y2: py(v) }), sv('text', { class: 'eixo', x: x0 - 6, y: py(v) + 4, 'text-anchor': 'end' }, fmt_n.format(v)));
  }
  const marcas = Math.min(5, dias.length);
  for (let k = 0; k < marcas; k += 1) {
    const i = Math.round(((dias.length - 1) * k) / Math.max(marcas - 1, 1));
    s.append(sv('text', { class: 'eixo', x: px(i), y: H - 6, 'text-anchor': 'middle' }, data_br(dias[i].d).slice(0, 5)));
  }
  const ult = dias[dias.length - 1];
  let yc = py(ult.c) + 4, yl = py(ult.l) + 4;
  if (Math.abs(yc - yl) < 12) { const m = (yc + yl) / 2; [yc, yl] = ult.c >= ult.l ? [m - 6, m + 6] : [m + 6, m - 6]; }
  [['c', 's1', 'Coletas', yc], ['l', 's2', 'Line-haul', yl]].forEach(([k, cls, nome, yr]) => {
    s.append(sv('polyline', { class: `linha ${cls}`, points: dias.map((x, i) => `${px(i).toFixed(1)},${py(x[k]).toFixed(1)}`).join(' ') }),
      sv('text', { class: 'rot', x: x1 + 6, y: yr }, nome));
  });
  const guia = sv('line', { class: 'base', y1: y0, y2: y1, visibility: 'hidden' });
  const m1 = sv('circle', { class: 'marca s1', r: 4, visibility: 'hidden' });
  const m2 = sv('circle', { class: 'marca s2', r: 4, visibility: 'hidden' });
  const alvo = sv('rect', { class: 'alvo', x: x0, y: y0, width: x1 - x0, height: y1 - y0 });
  alvo.addEventListener('mousemove', (e) => {
    const r = s.getBoundingClientRect();
    const xv = ((e.clientX - r.left) / r.width) * L;
    const i = Math.max(0, Math.min(dias.length - 1, Math.round(((xv - x0) / (x1 - x0)) * (dias.length - 1))));
    [guia, m1, m2].forEach((x) => x.setAttribute('visibility', 'visible'));
    guia.setAttribute('x1', px(i)); guia.setAttribute('x2', px(i));
    m1.setAttribute('cx', px(i)); m1.setAttribute('cy', py(dias[i].c)); m2.setAttribute('cx', px(i)); m2.setAttribute('cy', py(dias[i].l));
    g.mostrar(e, [data_br(dias[i].d), `Coletas: ${dias[i].c}`, `Line-haul: ${dias[i].l}`]);
  });
  alvo.addEventListener('mouseleave', () => { [guia, m1, m2].forEach((x) => x.setAttribute('visibility', 'hidden')); g.esconder(); });
  s.append(guia, m1, m2, alvo);
  g.c.append(s);
  return g.c;
}
function grafico_cascata(lh) {
  const g = cartao_grafico('Composição do custo do line-haul');
  const base = lh.filter((v) => v.status !== 'cancelada' && v.base !== null);
  const soma = (tipo) => base.reduce((s, v) => s + v.adicionais.filter(([t]) => t === tipo).reduce((a, [, x]) => a + x, 0), 0);
  const partes = [['Tarifa base', base.reduce((s, v) => s + v.base, 0)], ['Pedágio', soma('pedagio')], ['Diária', soma('diaria')],
    ['Ajudante', soma('ajudante')], ['Parada extra', soma('parada_extra')]].filter(([, v], i) => i === 0 || v > 0);
  const total = partes.reduce((s, [, v]) => s + v, 0);
  if (!total) { g.c.append(el('p', { class: 'tms-vazio', texto: 'Nenhum line-haul com valor no recorte.' })); return g.c; }
  let acc = 0;
  const etapas = partes.map(([n, v]) => { const e = { n, v, ini: acc, fim: acc + v }; acc += v; return e; });
  etapas.push({ n: 'Total', v: total, ini: 0, fim: total, total: true });
  const L = 420, H = 230, x0 = 48, x1 = L - 6, y0 = 18, y1 = H - 26;
  const { topo, passo } = escala(total);
  const py = (v) => y1 - ((y1 - y0) * v) / topo;
  const larg = (x1 - x0) / etapas.length;
  const s = sv('svg', { viewBox: `0 0 ${L} ${H}`, class: 'tms-g', role: 'img', 'aria-label': 'Composição do custo do line-haul' });
  for (let v = 0; v <= topo + 1e-9; v += passo) {
    s.append(sv('line', { class: 'grade', x1: x0, x2: x1, y1: py(v), y2: py(v) }), sv('text', { class: 'eixo', x: x0 - 6, y: py(v) + 4, 'text-anchor': 'end' }, moeda_curta(v)));
  }
  etapas.forEach((e, i) => {
    const x = x0 + i * larg + larg * 0.18, w = larg * 0.64, alto = Math.max(e.ini, e.fim), baixo = Math.min(e.ini, e.fim);
    s.append(sv('rect', { class: e.total ? 'bt' : 'b1', x, y: py(alto), width: w, height: Math.max(py(baixo) - py(alto), 1.5), rx: 3 }));
    if (i < etapas.length - 1) s.append(sv('line', { class: 'con', x1: x + w, x2: x0 + (i + 1) * larg + larg * 0.18, y1: py(e.fim), y2: py(e.fim) }));
    s.append(sv('text', { class: 'val', x: x + w / 2, y: py(alto) - 5, 'text-anchor': 'middle' }, `${e.total || i === 0 ? '' : '+'}${curto(e.v)}`));
    s.append(sv('text', { class: 'eixo', x: x + w / 2, y: H - 6, 'text-anchor': 'middle' }, e.n));
    const alvo = sv('rect', { class: 'alvo', x: x0 + i * larg, y: y0, width: larg, height: y1 - y0 });
    alvo.addEventListener('mousemove', (ev) => g.mostrar(ev, [e.n, fmt_r.format(e.v), e.total ? 'custo total do recorte' : `acumulado: ${fmt_r.format(e.fim)}`]));
    alvo.addEventListener('mouseleave', g.esconder);
    s.append(alvo);
  });
  s.append(sv('line', { class: 'base', x1: x0, x2: x1, y1, y2: y1 }));
  g.c.append(s);
  return g.c;
}

// ------------------------------------------------------------------ peças de tela
function campo(rotulo, controle, { obrigatorio, ajuda, id } = {}) {
  if (id) controle.id = id;
  return el('div', { class: `tms-campo ${obrigatorio ? 'tms-obrigatorio' : ''}`, 'data-campo': id || '' },
    el('label', { for: id || null, texto: rotulo }), controle, ajuda ? el('span', { class: 'tms-ajuda', texto: ajuda }) : null);
}
function selecao(opcoes, valor, vazio) {
  const s = el('select');
  if (vazio) s.append(el('option', { value: '', texto: vazio }));
  opcoes.forEach(([v, t]) => s.append(el('option', { value: v, texto: t })));
  s.value = valor ?? '';
  return s;
}
function tabela(colunas, linhas, { destaque, quebra } = {}) {
  if (!linhas.length) return el('div', { class: 'tms-tabela' }, el('div', { class: 'tms-vazio', texto: 'Nenhum registro encontrado.' }));
  return el('div', { class: 'tms-tabela' }, el('table', {},
    el('thead', {}, el('tr', {}, colunas.map(([t, , n]) => el('th', { class: n ? 'n' : '', texto: t })))),
    el('tbody', {}, linhas.map((l) => el('tr', { class: destaque && destaque(l) ? 'tms-novo' : '' },
      colunas.map(([, f, n], i) => el('td', { class: n ? 'n' : quebra === i ? 'tms-quebra' : '' }, f(l) ?? '')))))));
}
const msg = (tipo, texto) => el('div', { class: `tms-msg tms-${tipo}-msg`, texto });

// ------------------------------------------------------------------ telas
function tela_dashboard(alvo) {
  const f = estado.filtro;
  const dias = selecao([[7, 'Últimos 7 dias'], [15, 'Últimos 15 dias'], [30, 'Últimos 30 dias'], [45, 'Últimos 45 dias']], f.dias);
  const forn = selecao(FORNECEDORES.map((x) => [x, x]), f.forn, 'Todos');
  const rota = selecao([...ROTAS.filter((r) => r.tarifa).map((r) => [r.codigo, `${r.codigo} (line haul)`]), ...ROTAS_COLETA.map((r) => [r.codigo, `${r.codigo} (coleta)`])], f.rota, 'Todas');
  const aplicar = () => { estado.filtro = { dias: +dias.value, forn: forn.value, rota: rota.value }; render(); };
  [dias, forn, rota].forEach((x) => x.addEventListener('change', aplicar));
  const fim = HOJE, ini = somar(HOJE, -(f.dias - 1));
  const ant_fim = somar(ini, -1), ant_ini = somar(ant_fim, -(f.dias - 1));
  const ind = indicadores(ini, fim), ant = indicadores(ant_ini, ant_fim);
  alvo.append(
    el('div', { class: 'tms-tela-cab' }, el('h3', { texto: 'Dashboard' }), el('span', { class: 'tms-ajuda', texto: `Período ${data_br(ini)} a ${data_br(fim)} · comparação com ${data_br(ant_ini)} a ${data_br(ant_fim)}` })),
    el('div', { class: 'tms-cartao' }, el('div', { class: 'tms-filtros' }, campo('Período', dias, { id: 'tms-f-dias' }), campo('Fornecedor', forn, { id: 'tms-f-forn' }), campo('Rota', rota, { id: 'tms-f-rota' }))),
    el('div', { class: 'tms-indicadores', id: 'tms-indicadores' }, CARTOES.map(([k, t, p]) => el('div', { class: `tms-indicador ${p ? 'tms-principal-kpi' : ''}`, 'data-kpi': k },
      el('div', { class: 'tms-r' }, el('span', { texto: t }), el('span', { texto: k })), el('div', { class: 'tms-v', texto: fmt_k(ind[k]) }),
      el('div', { class: 'tms-d', texto: ind[k].d }), el('div', { class: 'tms-d', texto: variacao(ind[k].v, ant[k].v, ind[k].f) })))),
    el('div', { class: 'tms-graficos' }, grafico_barras(ind.lh), grafico_linhas(ini, fim, ind.lh, ind.col), grafico_cascata(ind.lh)),
  );
}

function tela_coletas(alvo) {
  const cf = estado.col_filtro;
  const busca = el('input', { inputmode: 'numeric', placeholder: 'Ex.: 8100120', value: cf.busca });
  const status = selecao(Object.entries(ROT_COL).map(([k, [t]]) => [k, t]), cf.status, 'Todos');
  const forn = selecao(FORNECEDORES.map((x) => [x, x]), cf.forn, 'Todos');
  const aplicar = () => { estado.col_filtro = { busca: busca.value.trim(), status: status.value, forn: forn.value }; estado.limite_col = 25; render(); };
  [status, forn, busca].forEach((x) => x.addEventListener('change', aplicar));
  const lista = COLETAS.filter((c) => (!cf.status || c.status === cf.status) && (!cf.forn || c.forn === cf.forn) && (!cf.busca || String(c.sm || '').includes(cf.busca)));
  const contagem = Object.keys(ROT_COL).map((k) => el('span', { class: `tms-pilula ${ROT_COL[k][1]}` }, `${ROT_COL[k][0]}: ${lista.filter((c) => c.status === k).length}`));
  const mais = lista.length > estado.limite_col ? el('div', { class: 'tms-barra' }, el('button', { class: 'tms-btn tms-pequeno', type: 'button',
    texto: `Mostrar mais (${lista.length - estado.limite_col} restantes)`, onclick: () => { estado.limite_col += 50; render(); } })) : null;
  alvo.append(
    el('div', { class: 'tms-tela-cab' }, el('h3', { texto: 'Consulta de coletas' }), el('span', { class: 'tms-ajuda', texto: 'Da mais recente para a mais antiga' })),
    el('div', { class: 'tms-cartao' }, el('div', { class: 'tms-filtros' }, campo('SM (contém)', busca, { id: 'tms-c-busca' }), campo('Situação', status, { id: 'tms-c-status' }), campo('Fornecedor', forn, { id: 'tms-c-forn' }))),
    el('div', { class: 'tms-resumo' }, el('span', { class: 'tms-pilula tms-acc', texto: `Coletas: ${fmt_n.format(lista.length)}` }), contagem),
    tabela([['Data', (c) => data_br(c.data)], ['SM', (c) => c.sm ?? '—', true], ['Cliente', (c) => c.cliente], ['Rota', (c) => c.rota], ['Fornecedor', (c) => c.forn],
      ['Motorista', (c) => c.motorista], ['Peso (kg)', (c) => fmt_n.format(c.peso), true], ['Situação', (c) => pilula(ROT_COL[c.status])]], lista.slice(0, estado.limite_col)),
    mais);
}

function tela_line_haul(alvo) {
  const lf = estado.lh_filtro;
  const status = selecao(Object.entries(ROT_LH).map(([k, [t]]) => [k, t]), lf.status, 'Todas');
  const rota = selecao(ROTAS.filter((r) => r.tarifa).map((r) => [r.codigo, r.codigo]), lf.rota, 'Todas');
  const forn = selecao(FORNECEDORES.map((x) => [x, x]), lf.forn, 'Todos');
  [status, rota, forn].forEach((x) => x.addEventListener('change', () => { estado.lh_filtro = { status: status.value, rota: rota.value, forn: forn.value }; estado.limite_lh = 25; render(); }));
  const lista = LH.filter((v) => (!lf.status || v.status === lf.status) && (!lf.rota || v.rota === lf.rota) && (!lf.forn || v.forn === lf.forn))
    .sort((a, b) => b.data - a.data || b.numero - a.numero);
  const mais = lista.length > estado.limite_lh ? el('div', { class: 'tms-barra' }, el('button', { class: 'tms-btn tms-pequeno', type: 'button',
    texto: `Mostrar mais (${lista.length - estado.limite_lh} restantes)`, onclick: () => { estado.limite_lh += 50; render(); } })) : null;
  alvo.append(
    el('div', { class: 'tms-tela-cab' }, el('h3', { texto: 'Consulta de line-haul' }),
      pode('incluir') ? el('button', { class: 'tms-btn tms-principal tms-pequeno', type: 'button', texto: 'Novo line-haul', onclick: () => ir('novo') }) : null),
    el('div', { class: 'tms-cartao' }, el('div', { class: 'tms-filtros' }, campo('Situação', status, { id: 'tms-l-status' }), campo('Rota', rota, { id: 'tms-l-rota' }), campo('Fornecedor', forn, { id: 'tms-l-forn' }))),
    el('div', { class: 'tms-resumo' }, el('span', { class: 'tms-pilula tms-acc', texto: `Line-haul: ${fmt_n.format(lista.length)}` }),
      el('span', { class: 'tms-pilula tms-critico', texto: `Atrasados: ${lista.filter(atrasado).length}` })),
    tabela([['Data op.', (v) => data_br(v.data)], ['Número', (v) => v.numero, true], ['SM', (v) => v.sm ?? '—', true], ['Rota', (v) => v.rota], ['Fornecedor', (v) => v.forn],
      ['Saída prog.', (v) => hora_br(v.saida_prog)], ['Saída real', (v) => hora_br(v.saida_real)],
      ['Situação', (v) => el('span', {}, pilula(ROT_LH[v.status]), atrasado(v) ? ' ' : null, atrasado(v) ? pilula(['Atrasado', 'tms-critico']) : null)],
      ['Valor', (v) => (valor_lh(v) === null ? '—' : fmt_r.format(valor_lh(v))), true]], lista.slice(0, estado.limite_lh), { destaque: (v) => v.numero === estado.destaque }),
    mais);
}

function sem_permissao(alvo, titulo, quem) {
  alvo.append(el('div', { class: 'tms-tela-cab' }, el('h3', { texto: titulo })),
    el('div', { class: 'tms-cartao tms-bloqueio' }, el('strong', { texto: 'Seu perfil não tem permissão para esta ação.' }),
      el('p', { texto: `No sistema, essa tela é de ${quem}. Troque o perfil em "Entrar como" para testar.` })));
}

/** Regras da inclusão de line-haul: as mesmas mensagens do sistema (SM, rota com tarifa, uma por rota e dia). */
function validar_line_haul(d, existentes = LH) {
  const erros = [];
  const r = ROTAS.find((x) => x.codigo === d.rota);
  if (d.sm === '' || d.sm === null || d.sm === undefined) erros.push(['sm', 'Informe a SM do line-haul.']);
  else if (!/^\d+$/.test(String(d.sm))) erros.push(['sm', 'A SM deve ser numérica.']);
  else { const outra = existentes.find((v) => String(v.sm) === String(d.sm)); if (outra) erros.push(['sm', `SM ${d.sm} já existe no line-haul ${outra.numero}.`]); }
  if (!r) erros.push(['rota', d.rota ? `Rota '${d.rota}' não encontrada no cadastro.` : 'Escolha a rota da malha: o line-haul só é criado a partir de rotas cadastradas.']);
  if (!d.data) erros.push(['data', 'Informe a data operacional (dd/mm/aaaa).']);
  if (r && d.data && !r.tarifa) erros.push(['rota', `A rota ${r.codigo} não tem tarifa ativa e vigente em ${data_br(d.data)} no tarifário. Peça o cadastro em Negociações de Fretes antes de incluir o line-haul.`]);
  if (r && d.data && r.tarifa) {
    const ex = existentes.find((v) => v.rota === r.codigo && v.status !== 'cancelada' && mesmo_dia(v.data, d.data));
    if (ex) erros.push(['data', `Já existe o line-haul ${ex.numero} desta rota em ${data_br(d.data)}. Informe a SM nele em vez de incluir outro.`]);
  }
  const faltam = [['motorista', 'motorista'], ['veiculo', 'veículo'], ['manifesto', 'manifesto']].filter(([k]) => !d[k]).map(([, t]) => t);
  if (faltam.length) erros.push(['motorista', `Informe ${faltam.length > 1 ? `${faltam.slice(0, -1).join(', ')} e ${faltam[faltam.length - 1]}` : faltam[0]} do line-haul.`]);
  if (d.manifesto && !/^\d+$/.test(String(d.manifesto))) erros.push(['manifesto', 'O manifesto deve ser numérico.']);
  return erros;
}
function criar_line_haul(d) {
  const r = ROTAS.find((x) => x.codigo === d.rota);
  const pts = r.pontos.map(([un, h, mais]) => com_hora(d.data, h, mais));
  const v = { numero: numero_lh++, sm: Number(d.sm), rota: r.codigo, data: d.data, forn: FORNECEDORES[r.forn], motorista: d.motorista, veiculo: d.veiculo,
    saida_prog: pts[0], saida_real: null, chegada_prog: pts[pts.length - 1], chegada_real: null, status: 'programada', base: r.tarifa,
    adicionais: r.pedagio ? [['pedagio', r.pedagio]] : [] };
  LH.push(v);
  return v;
}
function proxima_data_livre(codigo) {
  for (let i = 1; i < 30; i += 1) {
    const d = somar(HOJE, i);
    if (!LH.some((v) => v.rota === codigo && mesmo_dia(v.data, d) && v.status !== 'cancelada')) return d;
  }
  return somar(HOJE, 1);
}

function tela_novo(alvo) {
  if (!pode('incluir')) { sem_permissao(alvo, 'Inclusão de line-haul', 'Transporte e Administração'); return; }
  const aviso = el('div');
  const sm = el('input', { inputmode: 'numeric', placeholder: 'Ex.: 7001234' });
  const rota = selecao(ROTAS.map((r) => [r.codigo, `${r.codigo} · ${UNID[r.pontos[0][0]]} → ${UNID[r.pontos[r.pontos.length - 1][0]]}`]), 'LH-SPO-BHZ', 'Escolha a rota');
  const data = el('input', { type: 'date' });
  const forn = el('input', { readonly: true, placeholder: 'vem da tarifa da rota' });
  const mot = selecao(MOTORISTAS.map((m) => [m, m]), '', 'Escolha');
  const vei = selecao(VEICULOS.map((p) => [p, p]), '', 'Escolha');
  const manifesto = el('input', { inputmode: 'numeric', placeholder: 'Ex.: 450017112026' });
  const trecho = el('div', { class: 'tms-trecho' });
  const ler_data = () => (data.value ? de_iso(data.value) : null);
  function atualizar_rota() {
    const r = ROTAS.find((x) => x.codigo === rota.value);
    forn.value = r && r.forn !== null ? FORNECEDORES[r.forn] : '';
    trecho.replaceChildren();
    if (!r) return;
    const d = ler_data() || HOJE;
    r.pontos.forEach(([un, h, mais], i) => {
      if (i) trecho.append(el('span', { texto: '→' }));
      trecho.append(el('span', {}, el('b', { texto: un }), ` ${i === 0 ? 'saída' : 'chegada'} ${data_br(com_hora(d, h, mais))} ${h}`));
    });
    trecho.append(el('span', { class: 'tms-pilula tms-neutra', texto: `${fmt_n.format(r.km)} km` }),
      r.tarifa ? el('span', { class: 'tms-pilula tms-ok', texto: `tarifa ${fmt_r.format(r.tarifa)}` }) : el('span', { class: 'tms-pilula tms-critico', texto: 'sem tarifa' }));
    aviso.replaceChildren(r.tarifa ? '' : msg('aviso', `A rota ${r.codigo} não tem tarifa no tarifário: o line-haul não poderá ser incluído.`));
  }
  rota.addEventListener('change', () => { data.value = iso_local(proxima_data_livre(rota.value)); atualizar_rota(); });
  data.addEventListener('change', atualizar_rota);
  data.value = iso_local(proxima_data_livre('LH-SPO-BHZ'));
  atualizar_rota();
  const form = el('form', { novalidate: true, id: 'tms-form-novo' },
    el('div', { class: 'tms-form-grade' },
      campo('SM', sm, { obrigatorio: true, id: 'tms-n-sm', ajuda: 'Número da SM; o ID e o número interno são do sistema.' }),
      campo('Rota da malha', rota, { obrigatorio: true, id: 'tms-n-rota' }),
      campo('Data operacional', data, { obrigatorio: true, id: 'tms-n-data' }),
      campo('Fornecedor', forn, { obrigatorio: true, id: 'tms-n-forn', ajuda: 'Preenchido pela tarifa ativa da rota.' }),
      campo('Motorista', mot, { obrigatorio: true, id: 'tms-n-motorista' }),
      campo('Veículo', vei, { obrigatorio: true, id: 'tms-n-veiculo' }),
      campo('Manifesto', manifesto, { obrigatorio: true, id: 'tms-n-manifesto' })),
    el('div', { class: 'tms-cartao tms-pontos-rota' }, el('span', { class: 'kicker', texto: 'Pontos da rota' }), trecho),
    el('div', { class: 'tms-barra' }, el('button', { class: 'tms-btn tms-principal', type: 'submit', id: 'tms-btn-incluir', texto: 'Incluir line-haul' }),
      el('button', { class: 'tms-btn', type: 'button', id: 'tms-btn-exemplo', texto: 'Preencher exemplo', onclick: () => {
        sm.value = String(7000000 + Math.floor(rnd() * 99999)); mot.value = MOTORISTAS[3]; vei.value = VEICULOS[2]; manifesto.value = '450024112026';
      } })));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = { sm: sm.value.trim(), rota: rota.value, data: ler_data(), motorista: mot.value, veiculo: vei.value, manifesto: manifesto.value.trim() };
    const erros = validar_line_haul(d);
    form.querySelectorAll('.tms-campo').forEach((c) => c.classList.toggle('tms-erro', erros.some(([k]) => c.dataset.campo === `tms-n-${k}`)));
    if (erros.length) { aviso.replaceChildren(el('div', { class: 'tms-msg tms-erro-msg' }, erros.map(([, t]) => el('div', { texto: t })))); return; }
    const v = criar_line_haul(d);
    estado.destaque = v.numero;
    estado.lh_filtro = { status: '', rota: '', forn: '' };
    aviso_rapido(`Line-haul ${v.numero} incluído com a SM ${v.sm}. Ele já entra no dashboard.`);
    ir('linehaul');
  });
  alvo.append(el('div', { class: 'tms-tela-cab' }, el('h3', { texto: 'Inclusão de line-haul' }), el('span', { class: 'tms-ajuda', texto: 'Sempre a partir de uma rota da malha' })),
    aviso, el('div', { class: 'tms-cartao' }, form),
    el('p', { class: 'tms-ajuda', texto: 'Experimente: SM em branco, uma SM que já existe (por exemplo 5060001), a rota LH-SPO-FLN, que não tem tarifa, ou uma data em que a rota já tem line-haul.' }));
}

const CABECALHO_IMPORT = 'SM;Rota;Data operacional;Motorista;Veículo;Manifesto';
const exemplo_erros = () => [CABECALHO_IMPORT,
  `7100001;LH-SPO-CWB;${data_br(proxima_data_livre('LH-SPO-CWB'))};MT0001;VE001;450030112026`,
  `5060001;LH-SPO-RJO;${data_br(proxima_data_livre('LH-SPO-RJO'))};MT0002;VE002;450030112027`,
  `7100003;LH-SPO-XYZ;${data_br(somar(HOJE, 3))};MT0003;VE003;450030112028`,
  `7100004;LH-SPO-FLN;${data_br(somar(HOJE, 3))};MT0005;VE004;450030112029`,
  `7100001;LH-SPO-BHZ;31/02/2026;MT0006;VE005;`].join('\n');
const exemplo_ok = () => [CABECALHO_IMPORT,
  `7100001;LH-SPO-CWB;${data_br(proxima_data_livre('LH-SPO-CWB'))};MT0001;VE001;450030112026`,
  `7100002;LH-SPO-RJO;${data_br(proxima_data_livre('LH-SPO-RJO'))};MT0002;VE002;450030112027`,
  `7100003;LH-BSB-GYN;${data_br(proxima_data_livre('LH-BSB-GYN'))};MT0003;VE003;450030112028`,
  `7100004;LH-SPO-BHZ;${data_br(proxima_data_livre('LH-SPO-BHZ'))};MT0005;VE004;450030112029`].join('\n');
let texto_import = null;

function tela_importacao(alvo) {
  if (!pode('importar')) { sem_permissao(alvo, 'Importação em massa', 'Administração'); return; }
  if (texto_import === null) texto_import = exemplo_erros();
  const area = el('textarea', { spellcheck: 'false' });
  area.value = texto_import;
  area.addEventListener('input', () => { texto_import = area.value; });
  const resultado = el('div', { id: 'tms-resultado-import' });
  function processar(gravar) {
    const linhas = area.value.split(/\r?\n/).filter((l) => l.trim());
    const cab = (linhas.shift() || '').split(';').map((x) => x.trim().toLowerCase());
    const esperado = ['sm', 'rota', 'data operacional', 'motorista', 'veículo', 'manifesto'];
    if (esperado.some((c) => !cab.includes(c))) { resultado.replaceChildren(msg('erro', `Faltam colunas obrigatórias: use o cabeçalho ${CABECALHO_IMPORT}.`)); return; }
    const idx = Object.fromEntries(esperado.map((c) => [c, cab.indexOf(c)]));
    const erros = [], validos = [], simulados = [...LH], vistos = new Map();
    linhas.forEach((ln, i) => {
      const c = ln.split(';').map((x) => x.trim());
      const n_linha = i + 2;
      const data_txt = c[idx['data operacional']];
      const d = { sm: c[idx.sm], rota: c[idx.rota], data: ler_data_br(data_txt), motorista: c[idx.motorista], veiculo: c[idx['veículo']], manifesto: c[idx.manifesto] };
      const da_linha = [];
      if (data_txt && !d.data) da_linha.push("Coluna 'Data operacional': valor inválido; use data dd/mm/aaaa.");
      if (vistos.has(d.sm)) da_linha.push(`SM repetida na planilha (já aparece na linha ${vistos.get(d.sm)}).`);
      else {
        if (d.motorista && !MOTORISTAS.includes(d.motorista)) da_linha.push(`Motorista '${d.motorista}' não encontrado no cadastro.`);
        if (d.veiculo && !VEICULOS.includes(d.veiculo)) da_linha.push(`Veículo '${d.veiculo}' não encontrado no cadastro.`);
        validar_line_haul(d, simulados).forEach(([, t]) => { if (!(t.startsWith('Informe a data') && data_txt)) da_linha.push(t); });
      }
      if (d.sm) vistos.set(d.sm, n_linha);
      if (da_linha.length) erros.push({ linha: n_linha, texto: da_linha.join(' ') });
      else { validos.push(d); simulados.push({ sm: d.sm, rota: d.rota, data: d.data, status: 'programada', numero: '(desta planilha)' }); }
    });
    if (erros.length) {
      resultado.replaceChildren(msg('erro', `Nada foi gravado: ${erros.length} erro(s) em ${linhas.length} linha(s). Corrija a planilha e envie de novo.`),
        tabela([['Aba', () => 'Line-haul'], ['Linha', (e) => e.linha, true], ['Erro', (e) => e.texto]], erros, { quebra: 2 }));
      return;
    }
    if (!gravar) { resultado.replaceChildren(msg('ok', `Arquivo válido: ${validos.length} linha(s) sem erros. Nada foi gravado; clique em Importar para gravar.`)); return; }
    const criados = validos.map(criar_line_haul);
    estado.destaque = criados[criados.length - 1].numero;
    texto_import = exemplo_ok().replace(/71000/g, `72${String(Math.floor(rnd() * 900) + 100)}`);
    aviso_rapido(`Importação concluída: ${criados.length} line-haul. Veja na consulta e no dashboard.`);
    resultado.replaceChildren(msg('ok', `Importação concluída: ${criados.length} line-haul gravados de uma vez.`));
  }
  alvo.append(
    el('div', { class: 'tms-tela-cab' }, el('h3', { texto: 'Importação em massa' }), el('span', { class: 'tms-pilula tms-acc', texto: 'Só Administração' })),
    el('div', { class: 'tms-cartao' },
      el('p', { class: 'tms-ajuda', texto: 'No sistema, a planilha .xlsx vem de um modelo com uma aba por tipo. Aqui, a aba Line-haul aparece como texto separado por ponto e vírgula: edite à vontade.' }),
      campo('Aba Line-haul', area, { id: 'tms-imp-texto' }),
      el('div', { class: 'tms-barra' },
        el('button', { class: 'tms-btn', type: 'button', id: 'tms-btn-validar', texto: 'Validar (sem gravar)', onclick: () => processar(false) }),
        el('button', { class: 'tms-btn tms-principal', type: 'button', id: 'tms-btn-importar', texto: 'Importar', onclick: () => processar(true) }),
        el('button', { class: 'tms-btn', type: 'button', id: 'tms-btn-ex-erros', texto: 'Exemplo com erros', onclick: () => { area.value = texto_import = exemplo_erros(); resultado.replaceChildren(); } }),
        el('button', { class: 'tms-btn', type: 'button', id: 'tms-btn-ex-ok', texto: 'Exemplo corrigido', onclick: () => { area.value = texto_import = exemplo_ok(); resultado.replaceChildren(); } }))),
    resultado,
    el('p', { class: 'tms-ajuda', texto: 'Tudo ou nada: se qualquer linha tiver erro, nada é gravado e a lista mostra a linha e o motivo. Registros que já existem são recusados.' }));
}

// ------------------------------------------------------------------ navegação da demo
const TELAS = { dashboard: tela_dashboard, coletas: tela_coletas, linehaul: tela_line_haul, novo: tela_novo, importacao: tela_importacao };
function ir(t) { estado.tela = t; render(); document.getElementById('tms-tela').scrollIntoView({ block: 'nearest' }); }
function render() {
  const alvo = document.getElementById('tms-tela');
  alvo.replaceChildren();
  TELAS[estado.tela](alvo);
  document.querySelectorAll('#tms-menu button').forEach((b) => b.setAttribute('aria-current', b.dataset.tela === estado.tela ? 'page' : 'false'));
  document.querySelectorAll('#tms-menu .tms-cadeado').forEach((s) => { s.textContent = pode(s.dataset.acao) ? '' : 'sem acesso'; });
}
let temporizador;
function aviso_rapido(texto) {
  document.querySelector('.tms-toast')?.remove();
  const x = el('div', { class: 'tms-toast', role: 'status', texto });
  document.body.append(x);
  clearTimeout(temporizador);
  temporizador = setTimeout(() => x.remove(), 4500);
}

Promise.all([carregar_config('../dados'), carregar_bases('../dados', ['dim_unidades', 'dim_clientes'])]).then(([config, bases]) => {
  for (const e of document.querySelectorAll('[data-referencia]')) e.textContent = Aurora.formato.data(config.data_referencia);
  montar_rodape(document.getElementById('rodape'), config.empresa.aviso);
  gerar_cenario(config, bases);
  document.querySelectorAll('#tms-menu button').forEach((b) => b.addEventListener('click', () => ir(b.dataset.tela)));
  document.getElementById('tms-perfil').addEventListener('change', (e) => { estado.perfil = e.target.value; render(); });
  render_atual = render;
  render();
});
})(globalThis.Aurora = globalThis.Aurora || {});
