/** Mapa do site: os 6 BIs, na ordem de navegação, e os sistemas (ADR-019). */

(function (Aurora) {
'use strict';

const PAGINAS = [
  {
    id: 'bi1', arquivo: 'bi1_indicadores_operacionais.html', titulo: 'Indicadores Operacionais',
    curto: 'Indicadores', pergunta: 'Estamos entregando no prazo e onde está o desvio?',
    kpis: 'K01 a K06 · OTD, lead time, aging de atraso, pickup, emissões, baixas via app',
  },
  {
    id: 'bi2', arquivo: 'bi2_piso_vencimento.html', titulo: 'Piso – Vencimento por Cliente',
    curto: 'Piso', pergunta: 'O que está parado no piso e o que vence primeiro?',
    kpis: 'K07 a K11 · piso vencido, piso total, aging, classificação, sem entrada',
  },
  {
    id: 'bi3', arquivo: 'bi3_producao_do_dia.html', titulo: 'Produção do Dia',
    curto: 'Produção', pergunta: 'A unidade está produzindo o previsto, hora a hora?',
    kpis: 'K12 a K14 · aderência ao forecast, IN e OUT por hora, produtividade',
  },
  {
    id: 'bi4', arquivo: 'bi4_transporte_transferencias.html', titulo: 'Transporte e Transferências',
    curto: 'Transporte', pergunta: 'As viagens saem e chegam no horário?',
    kpis: 'K15 a K19 · SLA de trânsito e de expedição, atraso, ocorrências, transferido',
  },
  {
    id: 'bi5', arquivo: 'bi5_sla_coletas.html', titulo: 'SLA de Coletas',
    curto: 'Coletas', pergunta: 'Estamos coletando dentro do prazo?',
    kpis: 'K20 a K23 · SLA de coleta, aging, cancelamento, status por unidade',
  },
  {
    id: 'bi6', arquivo: 'bi6_contencioso.html', titulo: 'Contencioso e Indenizações',
    curto: 'Contencioso', pergunta: 'Quanto estamos perdendo com processos e indenizações, e por quê?',
    kpis: 'K24 a K30 · litigiosidade, estoque, taxa de êxito, valor pago, provisão, tempo, acordos',
  },
];

// Sistemas: projetos completos (não são BIs), com página própria de demonstração.
const PROJETOS = [
  {
    id: 'tms', arquivo: 'tms_mark_solution.html', titulo: 'TMS Mark Solution', curto: 'TMS',
    pergunta: 'Como programar, executar e custear coletas e transferências num só lugar?',
    resumo: 'Sistema web de gestão de transporte: coletas, malha, line-haul, tarifário, importação em massa e indicadores. Demonstração interativa na rede da Aurora Log.',
    destaques: 'FastAPI · PostgreSQL · 255 testes · 35 ADRs',
  },
];

// Casos: trabalhos fora da Aurora Log, com dados próprios (ADR-020). Informações fictícias.
const CASOS = [
  {
    id: 'caso_tt', arquivo: 'caso_teste_tecnico_powerbi.html', titulo: 'Teste técnico: vendas e validade em Power BI',
    curto: 'Teste técnico',
    pergunta: 'Quanto vendemos, quando, o que gira e o que vai vencer?',
    resumo: 'BI em Power BI feito para um teste técnico (Analista de Processos): 6 visões para uma startup de produtos próximos ao vencimento, com bases sujas tratadas e auditadas. Versão web com os mesmos números.',
    destaques: 'Power BI · DAX · Python · 4.690 correções rastreadas · informações fictícias',
  },
];

Aurora.sitio = { PAGINAS, PROJETOS, CASOS };
})(globalThis.Aurora = globalThis.Aurora || {});
