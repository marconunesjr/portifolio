// Caso Teste Técnico (Power BI): versão web das 6 páginas do painel.
// Informações fictícias — objeto de teste técnico. Os KPIs são recalculados no navegador a partir
// da base tratada exportada (dados/caso_tt.js) e conferem com a referência do projeto em Python.

(function (Aurora) {
'use strict';

const D = Aurora.caso_tt;
const V = { data: 0, hora: 1, sku: 2, prod: 3, cat: 4, cli: 5, uf: 6, cid: 7, qtd: 8, custo: 9, venda: 10 };
const R = { data: 0, sku: 1, prod: 2, cat: 3, forn: 4, qtd: 5, valor: 6, vida: 7, faixa: 8, status: 9, saldo: 10, dias: 11 };
const DIAS_SEMANA = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

// ------------------------------------------------------------------ formato (pt-BR)
// Número pt-BR com n casas (ponto de milhar, vírgula decimal). Sem Intl.NumberFormat para não
// acusar falso positivo na checagem de anonimização (ADR-020).
const casas = (n) => ({
  format: (v) => {
    // Arredonda pela representação decimal (0,15 → 0,2), como o Intl.NumberFormat.
    const abs = Math.abs(v);
    const arred = String(abs).includes('e') ? abs : Number(`${Math.round(Number(`${abs}e${n}`))}e-${n}`);
    const fixo = arred.toFixed(n);
    const [inteiro, decimal] = fixo.split('.');
    const sinal = v < 0 && Number(fixo) !== 0 ? '-' : '';
    return sinal + inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (decimal ? `,${decimal}` : '');
  },
});
const nf0 = casas(0);
const nf1 = casas(1);
const nf2 = casas(2);
const vazio = (v) => v === null || v === undefined || Number.isNaN(v) || !Number.isFinite(v);
const F = {
  int: (v) => (vazio(v) ? '—' : nf0.format(v)),
  dec1: (v) => (vazio(v) ? '—' : nf1.format(v)),
  dec2: (v) => (vazio(v) ? '—' : nf2.format(v)),
  pct: (v) => (vazio(v) ? '—' : `${nf1.format(100 * v)}%`),
  brl: (v) => (vazio(v) ? '—' : `R$ ${nf2.format(v)}`),
  brl_c: (v) => {
    if (vazio(v)) return '—';
    if (Math.abs(v) >= 1e6) return `R$ ${nf2.format(v / 1e6)} mi`;
    if (Math.abs(v) >= 1e3) return `R$ ${nf1.format(v / 1e3)} mil`;
    return `R$ ${nf2.format(v)}`;
  },
  data: (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '—'),
  mes: (ym) => `${MESES[Number(ym.slice(5, 7)) - 1]}/${ym.slice(2, 4)}`,
};
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cortar = (t, n = 38) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

// ------------------------------------------------------------------ utilidades de dados
const soma = (linhas, col) => linhas.reduce((s, l) => s + (l[col] || 0), 0);
const distintos = (linhas, col) => new Set(linhas.map((l) => l[col])).size;
function agrupar(linhas, chave) {
  const m = new Map();
  for (const l of linhas) {
    const k = typeof chave === 'function' ? chave(l) : l[chave];
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(l);
  }
  return m;
}
function mediana(valores) {
  const v = valores.filter((x) => !vazio(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const meio = Math.floor(v.length / 2);
  return v.length % 2 ? v[meio] : (v[meio - 1] + v[meio]) / 2;
}
const dividir = (a, b) => (b ? a / b : null);
function dia_semana(iso) { // 0 = segunda
  const d = new Date(`${iso}T12:00:00Z`).getUTCDay();
  return (d + 6) % 7;
}
function somar_dias(iso, n) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function inicio_semana(iso) { return somar_dias(iso, -dia_semana(iso)); }
function meses_entre(inicio, fim) {
  const lista = [];
  for (let m = inicio.slice(0, 7); m <= fim.slice(0, 7);) {
    lista.push(m);
    const [a, b] = m.split('-').map(Number);
    m = b === 12 ? `${a + 1}-01` : `${a}-${String(b + 1).padStart(2, '0')}`;
  }
  return lista;
}

// ------------------------------------------------------------------ gráficos (ECharts)
const observados = new WeakSet();
function cores() {
  const estilo = getComputedStyle(document.documentElement);
  const v = (nome, reserva) => estilo.getPropertyValue(nome).trim() || reserva;
  return {
    superficie: v('--superficie', '#ffffff'), texto: v('--texto', '#0f172a'), texto2: v('--texto-2', '#475569'),
    mudo: v('--texto-mudo', '#5f6b7c'), grade: v('--grade', '#e6e8ec'), eixo: v('--eixo', '#c5cbd4'),
    borda: v('--borda-forte', 'rgba(15,23,42,.18)'), neutro: v('--neutro', '#a3acb9'),
    s1: v('--serie-1', '#2a78d6'), s2: v('--serie-2', '#eb6834'), s3: v('--serie-3', '#1baf7a'), s4: v('--serie-4', '#eda100'),
    seq: [0, 1, 2, 3, 4].map((i) => v(`--seq-${i}`, ['#e8f1fc', '#9ec5f4', '#3987e5', '#1c5cab', '#0d366b'][i])),
    ok: v('--ok', '#0ca30c'), alerta: v('--alerta', '#fab219'), critico: v('--critico', '#d03b3b'),
  };
}
function desenhar(el, opcoes) {
  if (!el) return;
  if (typeof echarts === 'undefined') {
    el.innerHTML = '<p class="sub">Gráfico indisponível: não foi possível carregar a biblioteca de gráficos (sem acesso à internet?).</p>';
    el.style.height = 'auto';
    return;
  }
  // eslint-disable-next-line no-undef
  const g = echarts.getInstanceByDom(el) || echarts.init(el, null, { renderer: 'svg' });
  g.setOption(opcoes, true);
  if (!observados.has(el) && 'ResizeObserver' in window) {
    new ResizeObserver(() => g.resize()).observe(el);
    observados.add(el);
  }
}
function base(c, extra = {}) {
  return {
    backgroundColor: 'transparent',
    textStyle: { fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', color: c.texto2 },
    grid: { left: 8, right: 24, top: 30, bottom: 8, containLabel: true },
    tooltip: { backgroundColor: c.superficie, borderColor: c.borda, borderWidth: 1, textStyle: { color: c.texto, fontSize: 12 },
      extraCssText: 'border-radius:10px;box-shadow:0 4px 16px rgba(0,0,0,.12);', confine: true },
    animationDuration: 300,
    ...extra,
  };
}
const eixo_cat = (c, dados, extra = {}) => ({ type: 'category', data: dados, axisLine: { lineStyle: { color: c.eixo } },
  axisTick: { show: false }, axisLabel: { color: c.mudo, fontSize: 11, hideOverlap: true }, ...extra });
const eixo_val = (c, fmt, extra = {}) => ({ type: 'value', splitLine: { lineStyle: { color: c.grade } },
  axisLabel: { color: c.mudo, fontSize: 11, formatter: fmt }, ...extra });
const curto = (v) => (Math.abs(v) >= 1e6 ? `${nf1.format(v / 1e6)} mi` : Math.abs(v) >= 1e3 ? `${nf0.format(v / 1e3)} mil` : nf0.format(v));

function barras_h(el, { categorias, valores, fmt, cor, detalhes }) {
  const c = cores();
  desenhar(el, {
    ...base(c, { grid: { left: 8, right: 64, top: 8, bottom: 8, containLabel: true } }),
    tooltip: { ...base(c).tooltip, trigger: 'item',
      formatter: (i) => `<b>${esc(categorias[i.dataIndex])}</b><br>${fmt(valores[i.dataIndex])}${detalhes ? `<br><span style="opacity:.75">${esc(detalhes[i.dataIndex])}</span>` : ''}` },
    xAxis: eixo_val(c, curto, { axisLabel: { show: false } }),
    yAxis: eixo_cat(c, categorias.map((t) => cortar(t)), { inverse: true, axisLabel: { color: c.texto2, fontSize: 11 } }),
    series: [{ type: 'bar', barMaxWidth: 16, data: valores.map((v, i) => ({ value: v, itemStyle: { color: typeof cor === 'function' ? cor(i, c) : (cor || c.s1), borderRadius: [0, 4, 4, 0] } })),
      label: { show: true, position: 'right', color: c.texto2, fontSize: 11, formatter: (i) => fmt(i.value) } }],
  });
}

// ------------------------------------------------------------------ estado e filtros
const estado = { periodo: 'tudo', cat: '', uf: '', aba: 'geral', topn: 10 };
const todos_meses = meses_entre(D.meta.inicio, D.meta.fim);
const completos = new Set(D.meta.meses_completos);

function faixa_datas() {
  if (estado.periodo === 'tudo') return [D.meta.inicio, D.meta.fim];
  const m = estado.periodo;
  const fim_mes = somar_dias(`${meses_entre(m, somar_dias(`${m}-28`, 7))[1]}-01`, -1);
  return [`${m}-01` < D.meta.inicio ? D.meta.inicio : `${m}-01`, fim_mes > D.meta.fim ? D.meta.fim : fim_mes];
}
function filtrar_vendas(periodo = estado.periodo, ignorar_periodo = false) {
  const cat = estado.cat === '' ? null : Number(estado.cat);
  const uf = estado.uf === '' ? null : Number(estado.uf);
  return D.vendas.filter((l) => (ignorar_periodo || periodo === 'tudo' || l[V.data].startsWith(periodo))
    && (cat === null || l[V.cat] === cat) && (uf === null || l[V.uf] === uf));
}
function filtrar_receb(periodo = estado.periodo, ignorar_periodo = false) {
  const cat = estado.cat === '' ? null : Number(estado.cat);
  return D.receb.filter((l) => (ignorar_periodo || periodo === 'tudo' || (l[R.data] && l[R.data].startsWith(periodo)))
    && (cat === null || l[R.cat] === cat));
}
function mes_anterior() {
  if (estado.periodo === 'tudo') return null;
  const i = todos_meses.indexOf(estado.periodo);
  return i > 0 ? todos_meses[i - 1] : null;
}

function montar_filtros() {
  const el = document.getElementById('tt-filtros');
  const opcoes_mes = todos_meses.map((m) => `<option value="${m}">${F.mes(m)}${completos.has(m) ? '' : ' (parcial)'}</option>`).join('');
  el.innerHTML = `
    <div class="tt-campo"><label for="f-periodo">Período</label>
      <select id="f-periodo"><option value="tudo">Todo o período</option>${opcoes_mes}</select></div>
    <div class="tt-campo"><label for="f-categoria">Categoria</label>
      <select id="f-categoria"><option value="">Todas</option>${D.dic.categorias.map((c, i) => `<option value="${i}">${esc(c)}</option>`).join('')}</select></div>
    <div class="tt-campo"><label for="f-uf">UF (vendas)</label>
      <select id="f-uf"><option value="">Todas</option>${D.dic.ufs.map((u, i) => `<option value="${i}">${esc(u)}</option>`).join('')}</select></div>
    <div class="tt-campo"><button type="button" class="tt-limpar" id="f-limpar">Limpar filtros</button></div>
    <p class="tt-resumo-filtro" id="f-resumo" aria-live="polite"></p>`;
  const ligar = (id, chave) => el.querySelector(`#${id}`).addEventListener('change', (e) => { estado[chave] = e.target.value; render(); });
  ligar('f-periodo', 'periodo');
  ligar('f-categoria', 'cat');
  ligar('f-uf', 'uf');
  el.querySelector('#f-limpar').addEventListener('click', () => {
    Object.assign(estado, { periodo: 'tudo', cat: '', uf: '' });
    for (const id of ['f-periodo', 'f-categoria', 'f-uf']) el.querySelector(`#${id}`).selectedIndex = 0;
    render();
  });
}

// ------------------------------------------------------------------ abas
const ABAS = [
  { id: 'geral', titulo: 'Visão geral', pergunta: 'Como está o negócio?', render: render_geral },
  { id: 'produtos', titulo: 'Produtos e categorias', pergunta: 'O que mais vende e o que vende pouco?', render: render_produtos },
  { id: 'sazonalidade', titulo: 'Sazonalidade', pergunta: 'Quando vendemos?', render: render_sazonalidade },
  { id: 'operacao', titulo: 'Operação e validade', pergunta: 'O que entra, o que sai e o que vai vencer?', render: render_operacao },
  { id: 'clientes', titulo: 'Clientes e regiões', pergunta: 'Para quem vendemos?', render: render_clientes },
  { id: 'qualidade', titulo: 'Qualidade dos dados', pergunta: 'O que foi corrigido e como?', render: render_qualidade },
];
function montar_abas() {
  const el = document.getElementById('tt-abas');
  el.innerHTML = ABAS.map((a, i) => `<button type="button" class="tt-aba" role="tab" id="aba-${a.id}" data-aba="${a.id}"
    aria-selected="${a.id === estado.aba}" aria-controls="tt-conteudo"><span class="tt-num">${i + 1}</span>${esc(a.titulo)}</button>`).join('');
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-aba]');
    if (!b) return;
    estado.aba = b.dataset.aba;
    for (const x of el.querySelectorAll('.tt-aba')) x.setAttribute('aria-selected', String(x.dataset.aba === estado.aba));
    render();
  });
}

// ------------------------------------------------------------------ componentes
function kpi({ cod, titulo, valor, comp, det, principal }) {
  return `<article class="tt-kpi${principal ? ' tt-principal-kpi' : ''}" data-kpi="${cod}">
    <div class="tt-kpi-topo"><span>${esc(titulo)}</span><span class="tt-kpi-cod">${cod}</span></div>
    <div class="tt-kpi-valor">${valor}</div>
    ${comp ? `<div class="tt-kpi-comp ${comp.classe}">${comp.texto}</div>` : ''}
    ${det ? `<div class="tt-kpi-det">${det}</div>` : ''}
  </article>`;
}
/** Comparação com o mês anterior (só quando um mês está filtrado). */
function comparar(atual, anterior, { sentido = 'maior', fmt = F.int, relativa = true } = {}) {
  if (vazio(atual) || vazio(anterior) || anterior === 0) return null;
  const dif = relativa ? (atual - anterior) / anterior : atual - anterior;
  const classe = Math.abs(dif) < 1e-9 || sentido === 'neutro' ? 'neutra' : (dif > 0) === (sentido === 'maior') ? 'melhor' : 'pior';
  const seta = dif > 0 ? '▲' : dif < 0 ? '▼' : '•';
  return { classe, texto: `${seta} ${relativa ? `${nf1.format(100 * Math.abs(dif))}%` : fmt(Math.abs(dif))} vs mês anterior` };
}
function tabela(colunas, linhas, { limitada = false, vazio_txt = 'Nenhum registro para os filtros escolhidos.' } = {}) {
  if (!linhas.length) return `<p class="sub">${vazio_txt}</p>`;
  return `<div class="tt-tabela${limitada ? ' limitada' : ''}"><table><thead><tr>${colunas.map((c) => `<th scope="col"${c.num ? ' class="num"' : ''}>${esc(c.titulo)}</th>`).join('')}</tr></thead>
    <tbody>${linhas.map((l) => `<tr>${colunas.map((c) => `<td${c.num ? ' class="num"' : ''}>${c.valor(l)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const painel = (classe, id, titulo, sub, corpo = `<div class="tt-g" id="${id}" role="img" aria-label="${esc(titulo)}"></div>`) =>
  `<article class="tt-p ${classe}"><h3>${esc(titulo)}</h3>${sub ? `<p class="sub">${sub}</p>` : ''}${corpo}</article>`;

// ------------------------------------------------------------------ cálculos comuns
function kpis_vendas(linhas) {
  const un = soma(linhas, V.qtd);
  let com_custo = 0;
  let valor = 0;
  for (const l of linhas) if (l[V.custo] !== null) { com_custo += l[V.qtd]; valor += l[V.qtd] * l[V.custo]; }
  const vendas = distintos(linhas, V.venda);
  return { un, valor, cobertura: dividir(com_custo, un), vendas, clientes: distintos(linhas, V.cli),
    skus: distintos(linhas, V.sku), un_venda: dividir(un, vendas), itens_venda: dividir(linhas.length, vendas) };
}
function por(linhas, col, nome) {
  return [...agrupar(linhas, col)].map(([k, g]) => ({ chave: k, nome: nome ? nome(k) : k, un: soma(g, V.qtd), linhas: g }))
    .sort((a, b) => b.un - a.un);
}
function classes_abc(linhas) {
  const por_sku = [...agrupar(linhas, V.sku)].map(([k, g]) => ({ sku: k, un: soma(g, V.qtd) }))
    .sort((a, b) => b.un - a.un || a.sku - b.sku);
  const total = por_sku.reduce((s, x) => s + x.un, 0);
  let acum = 0;
  for (const x of por_sku) {
    acum += x.un;
    x.acum = acum;
    x.classe = acum * 100 <= 80 * total ? 'A' : acum * 100 <= 95 * total ? 'B' : 'C';
  }
  return { por_sku, total };
}
function risco(linhas_receb, n) {
  let un = 0;
  let rs = 0;
  for (const l of linhas_receb) {
    if (l[R.dias] !== null && l[R.dias] >= 0 && l[R.dias] <= n && l[R.saldo] > 0) { un += l[R.saldo]; rs += l[R.saldo] * (l[R.valor] || 0); }
  }
  return { un, rs };
}
function serie_mensal(linhas, col_data, valor) {
  const m = new Map(todos_meses.map((x) => [x, 0]));
  for (const l of linhas) if (l[col_data]) { const k = l[col_data].slice(0, 7); if (m.has(k)) m.set(k, m.get(k) + valor(l)); }
  return m;
}

// ------------------------------------------------------------------ 1. Visão geral
function render_geral(el) {
  const vendas = filtrar_vendas();
  const k = kpis_vendas(vendas);
  const ant = mes_anterior();
  const ka = ant ? kpis_vendas(filtrar_vendas(ant)) : null;
  const mensal = serie_mensal(filtrar_vendas('tudo'), V.data, (l) => l[V.qtd]);
  const media = [...mensal].filter(([m]) => completos.has(m)).reduce((s, [, v]) => s + v, 0) / completos.size;
  const r30 = risco(filtrar_receb('tudo', true), 30);
  const det_comp = (atual, anterior, opc) => comparar(atual, anterior, opc) || (estado.periodo === 'tudo' ? null : { classe: 'neutra', texto: 'sem mês anterior' });
  el.innerHTML = `<section class="tt-kpis">
      ${kpi({ cod: 'K01', titulo: 'Unidades vendidas', valor: F.int(k.un), principal: true, comp: ka ? det_comp(k.un, ka.un) : null,
    det: estado.periodo === 'tudo' ? `Média dos meses completos: ${F.int(media)} un./mês` : '' })}
      ${kpi({ cod: 'K02', titulo: 'Valor vendido estimado', valor: F.brl_c(k.valor), comp: ka ? det_comp(k.valor, ka.valor) : null,
    det: `A custo de entrada · cobertura ${F.pct(k.cobertura)} das unidades` })}
      ${kpi({ cod: 'K04', titulo: 'Vendas (pedidos)', valor: F.int(k.vendas), comp: ka ? det_comp(k.vendas, ka.vendas) : null })}
      ${kpi({ cod: 'K05', titulo: 'Clientes ativos', valor: F.int(k.clientes), comp: ka ? det_comp(k.clientes, ka.clientes) : null })}
      ${kpi({ cod: 'K06', titulo: 'Produtos vendidos', valor: F.int(k.skus), comp: ka ? det_comp(k.skus, ka.skus) : null })}
      ${kpi({ cod: 'K21', titulo: 'Saldo em risco ≤ 30 dias', valor: `${F.int(r30.un)} un.`, det: `${F.brl_c(r30.rs)} a custo · foto em ${F.data(D.meta.referencia)}` })}
    </section>
    <section class="tt-paineis">
      ${painel('inteiro', 'g-mensal', 'Evolução mensal de unidades vendidas', 'Colunas cinza = meses parciais (fora da média). Linha = média dos meses completos.')}
      ${painel('meio', 'g-cat', 'Unidades por categoria', 'Participação no período filtrado.')}
      ${painel('meio', 'g-uf', 'Unidades por UF', 'Destino das vendas.')}
      ${painel('inteiro', '', 'Insights', '', '<ul class="tt-insights" id="tt-insights"></ul>')}
    </section>`;
  const c = cores();
  const meses = [...mensal.keys()];
  const sel = estado.periodo;
  desenhar(document.getElementById('g-mensal'), {
    ...base(c),
    tooltip: { ...base(c).tooltip, trigger: 'axis', valueFormatter: (v) => `${F.int(v)} un.` },
    legend: { show: false },
    xAxis: eixo_cat(c, meses.map(F.mes)),
    yAxis: eixo_val(c, curto),
    series: [
      { name: 'Unidades', type: 'bar', barMaxWidth: 34, data: meses.map((m) => ({ value: mensal.get(m),
        itemStyle: { color: !completos.has(m) ? c.neutro : (sel === 'tudo' || sel === m ? c.s1 : c.seq[1]), borderRadius: [4, 4, 0, 0] } })),
      label: { show: true, position: 'top', color: c.texto2, fontSize: 11, formatter: (i) => curto(i.value) } },
      { name: 'Média (meses completos)', type: 'line', data: meses.map(() => Math.round(media)), symbol: 'none',
        lineStyle: { color: c.texto2, type: [4, 3], width: 1 } },
    ],
  });
  const cats = por(vendas, V.cat, (i) => D.dic.categorias[i]);
  barras_h(document.getElementById('g-cat'), { categorias: cats.map((x) => x.nome), valores: cats.map((x) => x.un), fmt: F.int,
    detalhes: cats.map((x) => `${F.pct(dividir(x.un, k.un))} das unidades`) });
  const ufs = por(vendas, V.uf, (i) => D.dic.ufs[i]);
  barras_h(document.getElementById('g-uf'), { categorias: ufs.map((x) => x.nome), valores: ufs.map((x) => x.un), fmt: F.int, cor: (i, cc) => cc.s3,
    detalhes: ufs.map((x) => `${F.pct(dividir(x.un, k.un))} das unidades`) });

  // insights
  const pico = [...mensal].filter(([m]) => completos.has(m)).sort((a, b) => b[1] - a[1])[0];
  const abc = classes_abc(vendas);
  const nA = abc.por_sku.filter((x) => x.classe === 'A');
  const lider = por(vendas, V.prod, (i) => D.dic.produtos[i])[0];
  const risco_cat = [...agrupar(filtrar_receb('tudo', true), R.cat)].map(([kk, g]) => [kk, risco(g, 30).un]).sort((a, b) => b[1] - a[1])[0];
  const itens = [];
  if (k.un) {
    itens.push(`${F.int(k.un)} unidades em ${F.int(k.vendas)} vendas para ${F.int(k.clientes)} clientes. Categoria líder: <b>${esc(cats[0].nome)}</b> (${F.pct(dividir(cats[0].un, k.un))}).`);
    itens.push(`<b>${F.int(nA.length)} produtos</b> (classe A) concentram ${F.pct(dividir(nA.reduce((s, x) => s + x.un, 0), abc.total))} das unidades. Mais vendido: ${esc(lider.nome)} (${F.int(lider.un)} un.).`);
  } else {
    itens.push('Nenhuma venda para os filtros escolhidos.');
  }
  if (pico) itens.push(`Mês de pico: <b>${F.mes(pico[0])}</b>, ${F.pct(pico[1] / media - 1)} acima da média dos meses completos.`);
  if (r30.un) itens.push(`<b>${F.int(r30.un)} un.</b> (${F.brl_c(r30.rs)}) vencem em até 30 dias${risco_cat && risco_cat[1] ? `, principalmente em ${esc(D.dic.categorias[risco_cat[0]])}` : ''}. Ver aba 4.`);
  document.getElementById('tt-insights').innerHTML = itens.map((t) => `<li>${t}</li>`).join('');
}

// ------------------------------------------------------------------ 2. Produtos e categorias
function render_produtos(el) {
  const vendas = filtrar_vendas();
  const k = kpis_vendas(vendas);
  const abc = classes_abc(vendas);
  const resumo_abc = ['A', 'B', 'C'].map((cl) => {
    const g = abc.por_sku.filter((x) => x.classe === cl);
    return { cl, n: g.length, un: g.reduce((s, x) => s + x.un, 0) };
  });
  const classe_de = new Map(abc.por_sku.map((x) => [x.sku, x.classe]));
  const receb = filtrar_receb();
  const sku_vend_total = new Set(D.vendas.map((l) => l[V.sku]));
  const sem_venda = new Set(receb.filter((l) => !sku_vend_total.has(l[R.sku])).map((l) => l[R.sku]));
  const skus_receb = new Set(receb.map((l) => l[R.sku]));
  el.innerHTML = `<section class="tt-kpis">
      ${kpi({ cod: 'K06', titulo: 'Produtos vendidos', valor: F.int(k.skus), principal: true })}
      ${resumo_abc.map((x) => kpi({ cod: 'K14', titulo: `Classe ${x.cl}`, valor: `${F.int(x.n)} produtos`, det: `${F.pct(dividir(x.un, abc.total))} das unidades` })).join('')}
      ${kpi({ cod: 'K18', titulo: 'Recebidos sem venda (mesmo código)', valor: F.int(sem_venda.size),
    det: `${F.pct(dividir(sem_venda.size, skus_receb.size))} dos produtos recebidos · ver limitação abaixo` })}
    </section>
    <section class="tt-paineis">
      ${painel('meio', 'g-top', 'Ranking dos produtos mais vendidos', `Top <select id="f-topn" aria-label="Quantidade de produtos no ranking">${[10, 20, 30].map((n) => `<option${n === estado.topn ? ' selected' : ''}>${n}</option>`).join('')}</select> por unidades · cor = classe ABC.`,
    `<div class="tt-g alto" id="g-top" role="img" aria-label="Ranking dos produtos mais vendidos"></div>`)}
      ${painel('meio', 'g-abc', 'Curva ABC', '% acumulado das unidades × % dos produtos. A até 80%, B até 95%.')}
      ${painel('inteiro', '', 'Categorias', 'Unidades, participação e produtos por classe ABC.', '<div id="t-cat"></div>')}
      ${painel('inteiro', '', 'Produtos recebidos que não aparecem nas vendas', '',
    `<p class="tt-nota-dado">Entrada e saída usam codificações diferentes para o mesmo produto: só ${F.int(D.meta.skus_comuns)} códigos aparecem nas duas bases. Parte destes itens foi vendida com outro código — por isso a lista é um alerta de cadastro, não uma lista de produtos parados.</p>`)}
    </section>`;
  document.getElementById('f-topn').addEventListener('change', (e) => { estado.topn = Number(e.target.value); render(); });
  const c = cores();
  const prods = por(vendas, V.prod, (i) => D.dic.produtos[i]).slice(0, estado.topn);
  const classe_prod = prods.map((p) => classe_de.get(p.linhas[0][V.sku]) || 'C');
  const cor_cl = { A: c.s1, B: c.seq[1], C: c.neutro };
  barras_h(document.getElementById('g-top'), { categorias: prods.map((p) => p.nome), valores: prods.map((p) => p.un), fmt: F.int,
    cor: (i) => cor_cl[classe_prod[i]], detalhes: prods.map((p, i) => `${F.pct(dividir(p.un, k.un))} das unidades · classe ${classe_prod[i]}`) });
  const n = abc.por_sku.length;
  const pontos = abc.por_sku.map((x, i) => [100 * (i + 1) / n, 100 * x.acum / abc.total]);
  desenhar(document.getElementById('g-abc'), {
    ...base(c),
    tooltip: { ...base(c).tooltip, trigger: 'axis', formatter: (p) => `${nf1.format(p[0].value[0])}% dos produtos<br><b>${nf1.format(p[0].value[1])}%</b> das unidades` },
    xAxis: { type: 'value', min: 0, max: 100, axisLabel: { color: c.mudo, formatter: '{value}%' }, splitLine: { show: false }, name: '% dos produtos', nameLocation: 'middle', nameGap: 26, nameTextStyle: { color: c.mudo } },
    yAxis: eixo_val(c, '{value}%', { min: 0, max: 100 }),
    series: [{ type: 'line', data: pontos, showSymbol: false, lineStyle: { color: c.s1, width: 2 }, areaStyle: { color: c.s1, opacity: 0.08 },
      markLine: { silent: true, symbol: 'none', lineStyle: { color: c.texto2, type: [4, 3] }, label: { color: c.texto2, fontSize: 11, formatter: '{b}' },
        data: [{ yAxis: 80, name: 'A' }, { yAxis: 95, name: 'B' }] } }],
  });
  const cats = por(vendas, V.cat, (i) => D.dic.categorias[i]).map((x) => ({ ...x,
    skus: distintos(x.linhas, V.sku), a: new Set(x.linhas.filter((l) => classe_de.get(l[V.sku]) === 'A').map((l) => l[V.sku])).size }));
  document.getElementById('t-cat').innerHTML = tabela([
    { titulo: 'Categoria', valor: (x) => esc(x.nome) },
    { titulo: 'Unidades', num: true, valor: (x) => F.int(x.un) },
    { titulo: '% das unidades', num: true, valor: (x) => F.pct(dividir(x.un, k.un)) },
    { titulo: 'Produtos', num: true, valor: (x) => F.int(x.skus) },
    { titulo: 'Produtos classe A', num: true, valor: (x) => F.int(x.a) },
  ], cats);
}

// ------------------------------------------------------------------ 3. Sazonalidade
function render_sazonalidade(el) {
  const vendas = filtrar_vendas();
  const [ini, fim] = faixa_datas();
  // semanas ISO no intervalo
  const semanas = [];
  for (let s = inicio_semana(ini); s <= fim; s = somar_dias(s, 7)) semanas.push(s);
  const por_semana = new Map(semanas.map((s) => [s, 0]));
  for (const l of vendas) { const s = inicio_semana(l[V.data]); if (por_semana.has(s)) por_semana.set(s, por_semana.get(s) + l[V.qtd]); }
  const valores = semanas.map((s) => por_semana.get(s));
  const mm4 = valores.map((_, i) => (i < 3 ? null : (valores[i] + valores[i - 1] + valores[i - 2] + valores[i - 3]) / 4));
  // índice mensal (meses completos, com os filtros de categoria/UF)
  const mensal = serie_mensal(filtrar_vendas('tudo'), V.data, (l) => l[V.qtd]);
  const meses_c = [...mensal].filter(([m]) => completos.has(m));
  const media_m = meses_c.reduce((s, [, v]) => s + v, 0) / meses_c.length;
  // índice por dia da semana (divisor = ocorrências do dia no intervalo)
  const ocorr = [0, 0, 0, 0, 0, 0, 0];
  let dias = 0;
  for (let d = ini; d <= fim; d = somar_dias(d, 1)) { ocorr[dia_semana(d)] += 1; dias += 1; }
  const un_dia = [0, 0, 0, 0, 0, 0, 0];
  for (const l of vendas) un_dia[dia_semana(l[V.data])] += l[V.qtd];
  const total = un_dia.reduce((a, b) => a + b, 0);
  const media_d = total / dias;
  const ind_dia = un_dia.map((u, i) => (ocorr[i] && media_d ? (u / ocorr[i]) / media_d : null));
  const qui_sex = dividir(un_dia[3] + un_dia[4], total);
  // calor dia × hora
  const horas = [...new Set(D.vendas.map((l) => l[V.hora]))].sort((a, b) => a - b);
  const celulas = new Map();
  for (const l of vendas) { const kk = `${dia_semana(l[V.data])}|${l[V.hora]}`; celulas.set(kk, (celulas.get(kk) || 0) + l[V.qtd]); }
  let hora_pico = null;
  const por_hora = new Map();
  for (const l of vendas) por_hora.set(l[V.hora], (por_hora.get(l[V.hora]) || 0) + l[V.qtd]);
  if (por_hora.size) hora_pico = [...por_hora].sort((a, b) => b[1] - a[1])[0][0];
  const pico_m = meses_c.slice().sort((a, b) => b[1] - a[1])[0];
  el.innerHTML = `<section class="tt-kpis">
      ${kpi({ cod: 'K11', titulo: 'Mês de pico', valor: pico_m && media_m ? F.mes(pico_m[0]) : '—', principal: true, det: pico_m && media_m ? `Índice ${F.dec2(pico_m[1] / media_m)} (1,00 = média dos meses completos)` : '' })}
      ${kpi({ cod: 'K12', titulo: 'Quinta + sexta', valor: F.pct(qui_sex), det: 'Participação nas unidades do período' })}
      ${kpi({ cod: 'K12', titulo: 'Hora de pico', valor: hora_pico === null ? '—' : `${hora_pico}h`, det: 'Hora com mais unidades vendidas' })}
      ${kpi({ cod: 'K10', titulo: 'Média semanal', valor: `${F.int(dividir(valores.reduce((a, b) => a + b, 0), valores.length))} un.`, det: `${F.int(semanas.length)} semanas no período` })}
    </section>
    <section class="tt-paineis">
      ${painel('inteiro', 'g-semana', 'Unidades por semana e média móvel de 4 semanas', 'Semanas ISO (segunda a domingo) no período filtrado.')}
      ${painel('terco', 'g-ind-mes', 'Índice de sazonalidade por mês', 'Meses completos; linha = 1,00 (média).')}
      ${painel('terco', 'g-ind-dia', 'Índice por dia da semana', 'Média diária do dia ÷ média diária geral.')}
      ${painel('terco', 'g-calor', 'Dia da semana × hora', 'Unidades vendidas; mais escuro = mais unidades.')}
    </section>`;
  const c = cores();
  desenhar(document.getElementById('g-semana'), {
    ...base(c),
    tooltip: { ...base(c).tooltip, trigger: 'axis', valueFormatter: (v) => (vazio(v) ? '—' : `${F.int(v)} un.`) },
    xAxis: eixo_cat(c, semanas.map((s) => `${s.slice(8, 10)}/${s.slice(5, 7)}`)),
    yAxis: eixo_val(c, curto),
    series: [
      { name: 'Unidades', type: 'bar', barMaxWidth: 14, data: valores, itemStyle: { color: c.seq[1], borderRadius: [3, 3, 0, 0] } },
      { name: 'Média móvel 4 semanas', type: 'line', data: mm4, symbol: 'none', connectNulls: false, lineStyle: { color: c.s2, width: 2 } },
    ],
  });
  const linha_1 = { silent: true, symbol: 'none', lineStyle: { color: c.texto2, type: [4, 3] }, label: { show: false }, data: [{ yAxis: 1 }] };
  desenhar(document.getElementById('g-ind-mes'), {
    ...base(c),
    tooltip: { ...base(c).tooltip, trigger: 'axis', valueFormatter: (v) => F.dec2(v) },
    xAxis: eixo_cat(c, meses_c.map(([m]) => F.mes(m))),
    yAxis: eixo_val(c, (v) => F.dec1(v)),
    series: [{ type: 'bar', barMaxWidth: 22, data: meses_c.map(([, v]) => ({ value: media_m ? v / media_m : null,
      itemStyle: { color: media_m && v / media_m >= 1 ? c.s1 : c.seq[1], borderRadius: [3, 3, 0, 0] } })), markLine: linha_1 }],
  });
  desenhar(document.getElementById('g-ind-dia'), {
    ...base(c),
    tooltip: { ...base(c).tooltip, trigger: 'axis', valueFormatter: (v) => F.dec2(v) },
    xAxis: eixo_cat(c, DIAS_SEMANA),
    yAxis: eixo_val(c, (v) => F.dec1(v)),
    series: [{ type: 'bar', barMaxWidth: 22, data: ind_dia.map((v) => ({ value: v, itemStyle: { color: v >= 1 ? c.s1 : c.seq[1], borderRadius: [3, 3, 0, 0] } })), markLine: linha_1 }],
  });
  const dados_calor = [];
  for (let d = 0; d < 7; d += 1) horas.forEach((h, j) => dados_calor.push([j, d, celulas.get(`${d}|${h}`) || 0]));
  desenhar(document.getElementById('g-calor'), {
    ...base(c, { grid: { left: 8, right: 8, top: 8, bottom: 40, containLabel: true } }),
    tooltip: { ...base(c).tooltip, trigger: 'item', formatter: (i) => `${DIAS_SEMANA[i.value[1]]} · ${horas[i.value[0]]}h<br><b>${F.int(i.value[2])}</b> un.` },
    xAxis: eixo_cat(c, horas.map((h) => `${h}h`)),
    yAxis: eixo_cat(c, DIAS_SEMANA, { inverse: true }),
    visualMap: { min: 0, max: Math.max(1, ...dados_calor.map((x) => x[2])), orient: 'horizontal', left: 'center', bottom: 0,
      itemWidth: 10, itemHeight: 120, calculable: false, inRange: { color: c.seq }, textStyle: { color: c.mudo, fontSize: 10 }, text: ['mais', 'menos'] },
    series: [{ type: 'heatmap', data: dados_calor, itemStyle: { borderColor: c.superficie, borderWidth: 1, borderRadius: 2 } }],
  });
}

// ------------------------------------------------------------------ 4. Operação e validade
function render_operacao(el) {
  const receb = filtrar_receb();
  const vendas = filtrar_vendas();
  const un_rec = soma(receb, R.qtd);
  const pereciveis = receb.filter((l) => l[R.vida] !== null && l[R.faixa] !== 5);
  const curtos = pereciveis.filter((l) => l[R.faixa] === 0 || l[R.faixa] === 1);
  const pct_curto = dividir(soma(curtos, R.qtd), soma(pereciveis, R.qtd));
  const vida_med = mediana(pereciveis.map((l) => l[R.vida]));
  // sell-through e dias até a 1ª venda nos códigos comuns
  const rec_sku = agrupar(receb, R.sku);
  const ven_sku = agrupar(vendas, V.sku);
  let st_v = 0;
  let st_r = 0;
  const dias_1a = [];
  for (const [sku, g] of rec_sku) {
    const gv = ven_sku.get(sku);
    if (!gv) continue;
    st_r += soma(g, R.qtd);
    st_v += soma(gv, V.qtd);
    const d_rec = g.map((l) => l[R.data]).filter(Boolean).sort()[0];
    const d_ven = gv.map((l) => l[V.data]).sort()[0];
    if (d_rec && d_ven >= d_rec) dias_1a.push((Date.parse(d_ven) - Date.parse(d_rec)) / 864e5);
  }
  const foto = filtrar_receb('tudo', true);
  const r = [30, 60, 90].map((n) => risco(foto, n));
  const ant = mes_anterior();
  const comp_rec = ant ? comparar(un_rec, soma(filtrar_receb(ant), R.qtd), { sentido: 'neutro' }) : null;
  el.innerHTML = `<section class="tt-kpis">
      ${kpi({ cod: 'K15', titulo: 'Unidades recebidas', valor: F.int(un_rec), comp: comp_rec, det: `${F.int(receb.length)} itens de NF de entrada` })}
      ${kpi({ cod: 'K20', titulo: 'Chegam vencidos ou ≤ 30 dias', valor: F.pct(pct_curto), principal: true, det: 'Unidades perecíveis com vida útil curta na chegada' })}
      ${kpi({ cod: 'K19', titulo: 'Vida útil mediana na chegada', valor: `${F.int(vida_med)} dias` })}
      ${kpi({ cod: 'K16', titulo: 'Sell-through', valor: F.pct(dividir(st_v, st_r)), det: `Vendido ÷ recebido nos códigos comuns · 1ª venda em ${F.int(mediana(dias_1a))} dias (mediana)` })}
      ${kpi({ cod: 'K21', titulo: 'Saldo em risco 30 · 60 · 90 dias', valor: `${F.int(r[0].un)} · ${F.int(r[1].un)} · ${F.int(r[2].un)}`,
    det: `Unidades · ${F.brl_c(r[0].rs)} em 30 dias · foto em ${F.data(D.meta.referencia)}` })}
    </section>
    <section class="tt-paineis">
      ${painel('meio', 'g-rec-ven', 'Recebido × vendido por mês', 'Unidades (filtro de UF não se aplica ao recebimento).')}
      ${painel('meio', 'g-faixa', 'Vida útil na chegada', '% das unidades perecíveis recebidas, por faixa de dias.')}
      ${painel('meio', 'g-risco', 'Saldo em risco por categoria', 'Unidades de lotes que vencem em até 30, 60 e 90 dias (FEFO).')}
      ${painel('meio', '', 'Itens a agir: vencem em até 30 dias', 'Saldo teórico por lote, do vencimento mais próximo.', '<div id="t-agir"></div>')}
      ${painel('inteiro', '', 'Scorecard de fornecedores', 'Ordenado por unidades recebidas. Vermelho = acima da média de vida útil curta.', '<div id="t-forn"></div>')}
    </section>
    <p class="tt-nota-dado">Giro e saldo por lote usam só os ${F.int(D.meta.skus_comuns)} códigos que aparecem nas duas bases (entrada e saída usam codificações diferentes; ${F.int(D.meta.fefo.vendas_sem_entrada)} un. vendidas não têm entrada com o mesmo código). Leia como direcionais.</p>`;
  const c = cores();
  const m_rec = serie_mensal(filtrar_receb('tudo'), R.data, (l) => l[R.qtd]);
  const m_ven = serie_mensal(filtrar_vendas('tudo'), V.data, (l) => l[V.qtd]);
  desenhar(document.getElementById('g-rec-ven'), {
    ...base(c, { legend: { top: 0, textStyle: { color: c.texto2 } }, grid: { left: 8, right: 16, top: 36, bottom: 8, containLabel: true } }),
    tooltip: { ...base(c).tooltip, trigger: 'axis', valueFormatter: (v) => `${F.int(v)} un.` },
    xAxis: eixo_cat(c, todos_meses.map(F.mes)),
    yAxis: eixo_val(c, curto),
    series: [
      { name: 'Recebido', type: 'bar', barMaxWidth: 14, data: todos_meses.map((m) => m_rec.get(m)), itemStyle: { color: c.neutro, borderRadius: [3, 3, 0, 0] } },
      { name: 'Vendido', type: 'bar', barMaxWidth: 14, data: todos_meses.map((m) => m_ven.get(m)), itemStyle: { color: c.s1, borderRadius: [3, 3, 0, 0] } },
    ],
  });
  const faixas = D.dic.faixas.slice(0, 5);
  const tot_per = soma(pereciveis, R.qtd);
  const por_faixa = faixas.map((_, i) => soma(pereciveis.filter((l) => l[R.faixa] === i), R.qtd));
  desenhar(document.getElementById('g-faixa'), {
    ...base(c),
    tooltip: { ...base(c).tooltip, trigger: 'axis', formatter: (p) => `<b>${p[0].name}</b><br>${F.pct(dividir(por_faixa[p[0].dataIndex], tot_per))} · ${F.int(por_faixa[p[0].dataIndex])} un.` },
    xAxis: eixo_cat(c, faixas.map((f) => (f === 'Vencido' ? f : `${f} dias`))),
    yAxis: eixo_val(c, (v) => `${nf0.format(v)}%`),
    series: [{ type: 'bar', barMaxWidth: 36, data: por_faixa.map((u, i) => ({ value: tot_per ? 100 * u / tot_per : null,
      itemStyle: { color: i <= 1 ? c.critico : c.s1, borderRadius: [4, 4, 0, 0] } })),
    label: { show: true, position: 'top', color: c.texto2, fontSize: 11, formatter: (i) => `${nf1.format(i.value)}%` } }],
  });
  const cats_r = [...agrupar(foto, R.cat)].map(([kk, g]) => {
    const a = risco(g, 30).un;
    const b = risco(g, 60).un;
    const d = risco(g, 90).un;
    return { nome: D.dic.categorias[kk], a, b: b - a, d: d - b, total: d };
  }).filter((x) => x.total > 0).sort((x, y) => y.total - x.total);
  desenhar(document.getElementById('g-risco'), {
    ...base(c, { legend: { top: 0, textStyle: { color: c.texto2 } }, grid: { left: 8, right: 56, top: 36, bottom: 8, containLabel: true } }),
    tooltip: { ...base(c).tooltip, trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v) => `${F.int(v)} un.` },
    xAxis: eixo_val(c, curto, { axisLabel: { show: false } }),
    yAxis: eixo_cat(c, cats_r.map((x) => x.nome), { inverse: true, axisLabel: { color: c.texto2, fontSize: 11 } }),
    series: [
      { name: 'até 30 dias', type: 'bar', stack: 't', data: cats_r.map((x) => x.a), itemStyle: { color: c.critico }, barMaxWidth: 18 },
      { name: '31–60', type: 'bar', stack: 't', data: cats_r.map((x) => x.b), itemStyle: { color: c.alerta }, barMaxWidth: 18 },
      { name: '61–90', type: 'bar', stack: 't', data: cats_r.map((x) => x.d), itemStyle: { color: c.neutro }, barMaxWidth: 18,
        label: { show: true, position: 'right', color: c.texto2, fontSize: 11, formatter: (i) => F.int(cats_r[i.dataIndex].total) } },
    ],
  });
  const agir = foto.filter((l) => l[R.dias] !== null && l[R.dias] >= 0 && l[R.dias] <= 30 && l[R.saldo] > 0)
    .sort((a, b) => a[R.dias] - b[R.dias] || b[R.saldo] - a[R.saldo]);
  document.getElementById('t-agir').innerHTML = tabela([
    { titulo: 'Produto', valor: (l) => esc(cortar(D.dic.produtos[l[R.prod]], 44)) },
    { titulo: 'Categoria', valor: (l) => esc(D.dic.categorias[l[R.cat]]) },
    { titulo: 'Saldo (un.)', num: true, valor: (l) => F.int(l[R.saldo]) },
    { titulo: 'A custo', num: true, valor: (l) => F.brl(l[R.saldo] * (l[R.valor] || 0)) },
    { titulo: 'Vence em', num: true, valor: (l) => `${F.int(l[R.dias])} dias` },
  ], agir, { limitada: true, vazio_txt: 'Nenhum lote com saldo vencendo em até 30 dias para esta categoria.' });
  const media_curto = pct_curto;
  const forn = [...agrupar(receb, R.forn)].map(([kk, g]) => {
    const per = g.filter((l) => l[R.vida] !== null && l[R.faixa] !== 5);
    return { nome: D.dic.fornecedores[kk], un: soma(g, R.qtd), itens: g.length, vida: mediana(per.map((l) => l[R.vida])),
      curto: dividir(soma(per.filter((l) => l[R.faixa] <= 1), R.qtd), soma(per, R.qtd)),
      recup: dividir(g.filter((l) => l[R.status] === 1).length, g.length) };
  }).sort((a, b) => b.un - a.un);
  document.getElementById('t-forn').innerHTML = tabela([
    { titulo: 'Fornecedor', valor: (x) => esc(x.nome) },
    { titulo: 'Unidades', num: true, valor: (x) => F.int(x.un) },
    { titulo: 'Itens de NF', num: true, valor: (x) => F.int(x.itens) },
    { titulo: 'Vida útil mediana', num: true, valor: (x) => (x.vida === null ? '—' : `${F.int(x.vida)} dias`) },
    { titulo: '% vencido ou ≤ 30 dias', num: true, valor: (x) => (x.curto === null ? '—' : `<span class="tt-selo ${x.curto > media_curto ? 'alerta' : 'neutro'}">${F.pct(x.curto)}</span>`) },
    { titulo: '% preço recuperado', num: true, valor: (x) => F.pct(x.recup) },
  ], forn, { limitada: true });
}

// ------------------------------------------------------------------ 5. Clientes e regiões
function render_clientes(el) {
  const vendas = filtrar_vendas();
  const k = kpis_vendas(vendas);
  const clientes = por(vendas, V.cli, (i) => D.dic.clientes[i]);
  const top10 = clientes.slice(0, 10).reduce((s, x) => s + x.un, 0);
  const ant = mes_anterior();
  const ka = ant ? kpis_vendas(filtrar_vendas(ant)) : null;
  el.innerHTML = `<section class="tt-kpis">
      ${kpi({ cod: 'K05', titulo: 'Clientes ativos', valor: F.int(k.clientes), principal: true, comp: ka ? comparar(k.clientes, ka.clientes) : null })}
      ${kpi({ cod: 'K23', titulo: 'Concentração dos 10 maiores', valor: F.pct(dividir(top10, k.un)), det: 'Participação nas unidades' })}
      ${kpi({ cod: 'K07', titulo: 'Unidades por venda', valor: F.int(k.un_venda), comp: ka ? comparar(k.un_venda, ka.un_venda, { sentido: 'neutro' }) : null })}
      ${kpi({ cod: 'K08', titulo: 'Itens por venda', valor: F.dec1(k.itens_venda), det: 'Linhas de NF por venda' })}
    </section>
    <section class="tt-paineis">
      ${painel('meio', 'g-cli', 'Top 15 clientes', 'Unidades e participação (clientes identificados por código).',
    '<div class="tt-g alto" id="g-cli" role="img" aria-label="Top 15 clientes por unidades"></div>')}
      ${painel('meio', 'g-pareto-cli', 'Curva de concentração de clientes', '% acumulado das unidades pelos clientes em ordem.')}
      ${painel('meio', 'g-cli-mes', 'Clientes ativos e vendas por mês', 'Mostra se o crescimento vem de mais clientes ou de mais pedidos.')}
      ${painel('meio', '', 'Cidades', 'Unidades, vendas e clientes por cidade de destino.', '<div id="t-cid"></div>')}
    </section>`;
  const c = cores();
  const top15 = clientes.slice(0, 15);
  barras_h(document.getElementById('g-cli'), { categorias: top15.map((x) => x.nome), valores: top15.map((x) => x.un), fmt: F.int,
    detalhes: top15.map((x) => `${F.pct(dividir(x.un, k.un))} das unidades · ${F.int(distintos(x.linhas, V.venda))} vendas`) });
  let acum = 0;
  const pts = clientes.map((x, i) => { acum += x.un; return [i + 1, 100 * acum / k.un]; });
  desenhar(document.getElementById('g-pareto-cli'), {
    ...base(c),
    tooltip: { ...base(c).tooltip, trigger: 'axis', formatter: (p) => `${p[0].value[0]} clientes<br><b>${nf1.format(p[0].value[1])}%</b> das unidades` },
    xAxis: { type: 'value', min: 1, max: Math.max(1, clientes.length), axisLabel: { color: c.mudo }, splitLine: { show: false }, name: 'clientes', nameLocation: 'middle', nameGap: 26, nameTextStyle: { color: c.mudo } },
    yAxis: eixo_val(c, '{value}%', { min: 0, max: 100 }),
    series: [{ type: 'line', data: pts, showSymbol: false, lineStyle: { color: c.s1, width: 2 }, areaStyle: { color: c.s1, opacity: 0.08 },
      markLine: { silent: true, symbol: 'none', lineStyle: { color: c.texto2, type: [4, 3] }, label: { color: c.texto2, fontSize: 11, formatter: '10 clientes' }, data: [{ xAxis: 10 }] } }],
  });
  const tudo = filtrar_vendas('tudo');
  const por_mes = agrupar(tudo, (l) => l[V.data].slice(0, 7));
  desenhar(document.getElementById('g-cli-mes'), {
    ...base(c, { legend: { top: 0, textStyle: { color: c.texto2 } }, grid: { left: 8, right: 16, top: 36, bottom: 8, containLabel: true } }),
    tooltip: { ...base(c).tooltip, trigger: 'axis' },
    xAxis: eixo_cat(c, todos_meses.map(F.mes)),
    yAxis: eixo_val(c, (v) => nf0.format(v)),
    series: [
      { name: 'Vendas (pedidos)', type: 'bar', barMaxWidth: 16, data: todos_meses.map((m) => distintos(por_mes.get(m) || [], V.venda)), itemStyle: { color: c.seq[1], borderRadius: [3, 3, 0, 0] } },
      { name: 'Clientes ativos', type: 'line', data: todos_meses.map((m) => distintos(por_mes.get(m) || [], V.cli)), symbol: 'circle', symbolSize: 6, lineStyle: { color: c.s2, width: 2 }, itemStyle: { color: c.s2 } },
    ],
  });
  const cidades = por(vendas, V.cid, (i) => D.dic.cidades[i]).slice(0, 20);
  document.getElementById('t-cid').innerHTML = tabela([
    { titulo: 'Cidade / UF', valor: (x) => esc(x.nome) },
    { titulo: 'Unidades', num: true, valor: (x) => F.int(x.un) },
    { titulo: 'Vendas', num: true, valor: (x) => F.int(distintos(x.linhas, V.venda)) },
    { titulo: 'Clientes', num: true, valor: (x) => F.int(distintos(x.linhas, V.cli)) },
  ], cidades, { limitada: true });
}

// ------------------------------------------------------------------ 6. Qualidade dos dados
function render_qualidade(el) {
  const m = D.meta;
  const rec = m.valor_recuperado;
  const total_rec = (rec.Alta || 0) + (rec['Média'] || 0) + (rec.Baixa || 0);
  el.innerHTML = `<section class="tt-kpis">
      ${kpi({ cod: 'Q', titulo: 'Linhas lidas', valor: F.int(m.linhas_lidas.recebimento + m.linhas_lidas.expedicao), det: `${F.int(m.linhas_lidas.recebimento)} de recebimento + ${F.int(m.linhas_lidas.expedicao)} de expedição · nada apagado` })}
      ${kpi({ cod: 'Q', titulo: 'Correções registradas', valor: F.int(m.correcoes), principal: true, det: 'Cada uma com linha de origem, valor original → tratado, regra e confiança' })}
      ${kpi({ cod: 'R04', titulo: 'Preços sem vírgula recuperados', valor: F.int(total_rec), det: `${F.int(rec.Alta)} alta · ${F.int(rec['Média'])} média · ${F.int(rec.Baixa)} baixa confiança` })}
      ${kpi({ cod: 'R04', titulo: 'Acerto no backtest', valor: `${nf1.format(m.backtest.acerto)}%`, det: `${F.int(m.backtest.n)} preços corretos corrompidos de propósito` })}
    </section>
    <section class="tt-paineis">
      ${painel('dois-tercos', '', 'Regras de tratamento', 'Aplicadas numa base derivada; as abas originais não foram editadas (hash SHA-256 conferido).', '<div id="t-regras"></div>')}
      ${painel('terco', '', 'Antes → depois', 'Exemplos das "pegadinhas" encontradas.', '<div id="t-exemplos"></div>')}
      ${painel('inteiro', '', 'Recomendações de processo e controle', '', `<ul class="tt-insights">
        <li><b>Cadastro único de produto</b> entre entrada e saída (código, categoria e unidade de medida): hoje só ${F.int(m.skus_comuns)} códigos coincidem.</li>
        <li><b>Preço de venda na NF de expedição</b>, para medir faturamento e margem reais (hoje o valor é estimado a custo).</li>
        <li><b>Validação na entrada</b>: faixa de preço por produto, data de validade plausível e vida útil mínima exigida do fornecedor.</li>
        <li><b>Estoque por lote com FEFO</b> e rotina para itens a vencer (desconto, kit ou canal alternativo) — a missão da empresa é reduzir desperdício.</li>
        <li><b>Eventos logísticos</b> (separação, expedição, entrega) para medir nível de serviço e OTIF numa próxima etapa.</li>
      </ul>`)}
    </section>`;
  document.getElementById('t-regras').innerHTML = tabela([
    { titulo: 'Regra', valor: (r) => `<b>${esc(r.regra)}</b>` },
    { titulo: 'O quê', valor: (r) => esc(r.nome) },
    { titulo: 'Base', valor: (r) => esc(r.base) },
    { titulo: 'Linhas', num: true, valor: (r) => (r.linhas ? F.int(r.linhas) : '<span class="tt-selo neutro">derivada</span>') },
  ], D.regras, { limitada: true });
  document.getElementById('t-exemplos').innerHTML = tabela([
    { titulo: 'Item', valor: (x) => `<b>${esc(x.regra)}</b> · ${esc(cortar(x.item, 30))}` },
    { titulo: 'Antes → depois', valor: (x) => `${esc(x.antes)} → <b>${esc(x.depois)}</b>` },
  ], D.exemplos);
}

// ------------------------------------------------------------------ montagem
function resumo_filtros() {
  const [ini, fim] = faixa_datas();
  const partes = [`Período: ${F.data(ini)} a ${F.data(fim)}`];
  if (estado.periodo !== 'tudo' && !completos.has(estado.periodo)) partes.push('mês parcial');
  if (estado.cat !== '') partes.push(`categoria ${D.dic.categorias[Number(estado.cat)]}`);
  if (estado.uf !== '') partes.push(`UF ${D.dic.ufs[Number(estado.uf)]}`);
  const ant = mes_anterior();
  partes.push(ant ? `comparado com ${F.mes(ant)}` : estado.periodo === 'tudo' ? 'comparações com a média dos meses completos' : 'sem mês anterior para comparar');
  document.getElementById('f-resumo').textContent = `${partes.join(' · ')}.`;
}
function render() {
  const aba = ABAS.find((a) => a.id === estado.aba);
  const el = document.getElementById('tt-conteudo');
  el.setAttribute('aria-labelledby', `aba-${aba.id}`);
  el.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.innerHTML = `<p class="tt-painel-pergunta">${esc(aba.pergunta)}</p><div id="tt-aba-corpo"></div>`;
  el.appendChild(wrap);
  aba.render(document.getElementById('tt-aba-corpo'));
  resumo_filtros();
}
function montar_mapa() {
  const linhas = [
    ['1. Volume total de vendas (período, produto, categoria)', '1 Visão geral · 2 Produtos e categorias'],
    ['2. Ranking dos produtos mais vendidos', '2 Produtos e categorias (Top N + curva ABC)'],
    ['3. Sazonalidade e variações ao longo do tempo', '3 Sazonalidade (média móvel, índices, dia × hora)'],
    ['4. Análises operacionais e logísticas', '4 Operação e validade · 5 Clientes e regiões'],
    ['5. KPIs para a gestão', 'Cards de todas as visões, com comparação'],
    ['6. Visão consolidada para decisão rápida', '1 Visão geral (KPIs + insights) · 6 Qualidade dos dados'],
  ];
  document.getElementById('tt-mapa').innerHTML = tabela([
    { titulo: 'Ponto pedido no desafio', valor: (l) => esc(l[0]) },
    { titulo: 'Onde está a resposta', valor: (l) => esc(l[1]) },
  ], linhas);
}
function montar_resumo() {
  const m = D.meta;
  document.getElementById('tt-resumo').innerHTML = [
    ['6 / 6', 'pontos mínimos do desafio atendidos'],
    [F.int(m.correcoes), 'correções rastreadas, linha a linha'],
    [`${nf1.format(m.backtest.acerto)}%`, 'acerto na recuperação dos preços'],
    ['131', 'medidas DAX no Power BI original'],
  ].map(([v, t]) => `<div><dt>${v}</dt><dd>${t}</dd></div>`).join('');
  for (const el of document.querySelectorAll('[data-tt-inicio]')) el.textContent = F.data(m.inicio);
  for (const el of document.querySelectorAll('[data-tt-fim]')) el.textContent = F.data(m.fim);
  for (const el of document.querySelectorAll('[data-tt-referencia]')) el.textContent = F.data(m.referencia);
  for (const el of document.querySelectorAll('[data-tt-backtest]')) el.textContent = `${nf1.format(m.backtest.acerto)}%`;
  for (const el of document.querySelectorAll('[data-tt-comuns]')) el.textContent = F.int(m.skus_comuns);
}
function montar_moldura() {
  const topo = document.getElementById('topo');
  const rodape = document.getElementById('rodape');
  if (Aurora.componentes && Aurora.componentes.montar_topo) {
    Aurora.componentes.montar_topo(topo, { atual: 'caso_tt', prefixo_paginas: '', prefixo_inicio: '../' });
  }
  if (Aurora.tema && Aurora.tema.iniciar_tema) Aurora.tema.iniciar_tema();
  rodape.innerHTML = `<span>${esc(D.meta.aviso)} Empresa, clientes e fornecedores identificados por códigos.</span>
    <span>Power BI · DAX · Python — versão web em HTML, CSS e JavaScript puros com Apache ECharts</span>`;
}

function iniciar() {
  montar_moldura();
  if (!D) {
    document.getElementById('carregando').textContent = 'Não foi possível carregar os dados do caso.';
    return;
  }
  montar_resumo();
  montar_filtros();
  montar_abas();
  montar_mapa();
  document.getElementById('carregando').remove();
  render();
}
iniciar();

Aurora.caso_tt_pagina = { kpis_vendas, classes_abc, risco, estado, render };
})(globalThis.Aurora = globalThis.Aurora || {});
