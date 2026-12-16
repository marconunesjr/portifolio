# Decisões e pendências

## Decisões (ADR)

### ADR-001 — Dados 100% sintéticos e versionados
- **Contexto:** os BIs de referência usam dados corporativos, que não podem ser publicados.
- **Decisão:** gerar todas as bases por script, com semente fixa, e versionar os JSON.
- **Alternativas:** anonimizar dados reais (risco de reidentificação e de uso indevido); gerar dados no navegador (difícil de testar).
- **Consequências:** o site é reprodutível e publicável; os números não refletem nenhuma operação real.

### ADR-002 — Anonimização total
- **Contexto:** o repositório será público.
- **Decisão:** empresa, clientes, unidades, pessoas, tabelas e consultas de origem não aparecem em nenhum arquivo versionado. A lista de termos proibidos fica em `referencias/`, fora do Git, assim como `_prompts/`.
- **Alternativas:** manter nomes de clientes conhecidos para dar realismo (descartado).
- **Consequências:** a checagem de anonimização passa a ser critério de pronto de toda fase.

### ADR-003 — Site estático sem framework, publicado no GitHub Pages
- **Contexto:** o portfólio precisa de um link público, sem custo e sem servidor.
- **Decisão:** HTML, CSS e JavaScript puros, com ECharts; publicação de `dist/` por GitHub Actions.
- **Alternativas:** framework de front-end com build (mais complexidade sem ganho para 6 páginas); ferramenta de BI publicada (exige licença ou conta).
- **Consequências:** nenhuma dependência de build; o código das páginas fica legível para quem avaliar o portfólio.

### ADR-004 — KPIs calculados no navegador por um único módulo
- **Contexto:** os filtros precisam recalcular os KPIs.
- **Decisão:** todas as fórmulas ficam em `src/js/kpis.js`, como funções puras; as páginas só chamam o módulo. O gerador não grava KPI pronto.
- **Alternativas:** pré-calcular todas as combinações de filtro (explosão de arquivos); repetir fórmulas em cada página (risco de divergência).
- **Consequências:** um teste por KPI garante a fórmula; as bases precisam ser leves o bastante para o navegador.

### ADR-005 — Metas fictícias arbitradas
- **Contexto:** não há metas reais a divulgar.
- **Decisão:** usar OTD ≥ 95%, piso vencido ≤ 5%, aderência ao forecast ≥ 95%, SLA de trânsito ≥ 92%, SLA de expedição ≥ 95%, transferido ≥ 98% e SLA de coleta ≥ 90%, todas em `config/config.yaml`.
- **Alternativas:** não mostrar metas (perde o semáforo e a leitura gerencial).
- **Consequências:** as metas podem ser trocadas sem mexer no código.

### ADR-006 — Filtro de cliente nas bases sem cliente natural
- **Contexto:** os 4 filtros valem para todos os BIs, mas produção por hora e viagens não têm cliente na origem.
- **Decisão:** a produção por hora e o forecast são gerados por cliente; as viagens recebem `cliente_principal_id` e os manifestos, `cliente_id`. A produtividade por operador (K14) não tem cliente e não reage a esse filtro; a página informa isso.
- **Alternativas:** desabilitar o filtro de cliente nesses BIs.
- **Consequências:** `bi3_producao_hora` fica maior e pode precisar de agregação (ver docs/03).

### ADR-007 — Regras de borda dos KPIs propostas na documentação
- **Contexto:** o autor confirmou as fórmulas principais; algumas regras de borda não foram discutidas.
- **Decisão:** adotar, até revisão: (a) K01 conta como fora do prazo o CT-e em aberto com limite até a data de referência e o devolvido; (b) K04 usa como denominador os CT-es com vencimento no período; (c) K15 compara a duração realizada com a prevista, e K16 mede só a pontualidade da saída; (d) K20 exclui canceladas do denominador e conta como fora do prazo a coleta em aberto com prazo vencido; (e) faixas de aging de `config.yaml`.
- **Alternativas:** medir K15 pelo horário de chegada, o que misturaria atraso de saída com atraso de trânsito.
- **Consequências:** se o autor alterar alguma regra, mudam docs/07 e os testes do KPI correspondente.

### ADR-008 — Sem turnos e sem cut-off
- **Contexto:** os BIs de referência leem a produção por hora.
- **Decisão:** não modelar turnos nem cut-off; a produção é lida por hora cheia, das 6h às 21h.
- **Alternativas:** criar turnos fictícios.
- **Consequências:** nenhuma regra de virada de dia operacional é necessária.

### ADR-009 — Formato dos JSON e parâmetros exportados (Fase 1)
- **Contexto:** a produção por hora tem 120 mil linhas e o limite é de 5 MB por arquivo (RNF03).
- **Decisão:** gravar todas as bases em JSON colunar; colunas de texto e data com poucos valores distintos viram domínio + índices (`etl/dados_io.py` grava, `src/js/dados.js` lê). O gerador exporta `src/dados/config_site.json` com datas, calendário, metas, faixas e regionais. Os parâmetros do cenário sintético (ofensores, porte das unidades, sazonalidade, clientes por unidade, segmentos) ficam numa nova seção `cenario` e em `segmentos_clientes` de `config.yaml`.
- **Alternativas:** um JSON de objetos por linha (cerca de 3 vezes maior); agregar a produção dos dias antigos (perderia o detalhe hora × dia nos 90 dias).
- **Consequências:** 5,7 MB no total, maior arquivo com 1,7 MB; nenhuma agregação foi necessária em `bi3_producao_hora`.

### ADR-010 — Horário de produção por tipo de dia
- **Contexto:** docs/03 prevê cerca de 120 mil linhas em `bi3_producao_hora` e docs/07 lê a produção das 6h às 21h.
- **Decisão:** cada unidade atende 8 clientes (`cenario.clientes_por_unidade`); a produção existe das 6h às 21h em dia útil, das 6h às 15h no sábado e das 8h às 15h em domingo e feriado. Fora desses horários não há linha.
- **Consequências:** exatamente 120.000 linhas e 8.640 linhas de forecast; o mapa de calor mostra a operação menor no fim de semana.

### ADR-011 — Colunas de filtro nas bases do BI 1 e K06 sem cliente
- **Contexto:** docs/07 não diz qual unidade dos CT-es o filtro usa, e `bi1_entregas_courier` não tem cliente.
- **Decisão:** nos CT-es, unidade e UF/regional usam a unidade de destino (quem entrega); nas emissões, a unidade de origem; nas entregas por courier, a unidade do courier. O filtro de cliente não altera o K06, e a página informa isso (mesma solução do ADR-006 para o K14).
- **Alternativas:** filtrar CT-es pela origem (misturaria o desvio de quem emite com o de quem entrega).
- **Consequências:** "onde está o desvio" aponta a unidade de entrega.

### ADR-012 — Complementos às regras de borda do ADR-007
- **Contexto:** dois casos não estão escritos em docs/07.
- **Decisão:** (a) no K01, K03 e K04, CT-e em aberto com `limite_cliente` depois da data de referência ainda não venceu e fica fora do denominador, por analogia com a regra do K20 (nos dados atuais não há esse caso, pois todo limite está dentro dos 90 dias); (b) no K03, atraso de 0 dia útil (por exemplo, vencido na sexta e em aberto na referência, que é um sábado) entra na primeira faixa ("1"). As fórmulas e metas de docs/07 não foram alteradas.
- **Consequências:** os dois casos têm teste em `tests/kpis.test.js`. Entram na revisão da pendência P03.

### ADR-013 — Recálculo em Python só para validar os dados
- **Contexto:** docs/08 pede que o gerador falhe se L14 ou P01–P06 não passarem, o que exige calcular percentuais no Python; o ADR-004 pede uma única implementação de cada KPI.
- **Decisão:** a implementação oficial continua sendo `src/js/kpis.js`. `etl/qualidade.py` recalcula apenas os percentuais gerais e por grupo usados nas checagens, e `tests/test_consistencia_kpis.py` compara esses números com os de `kpis.js` rodando no Node.
- **Consequências:** se uma fórmula mudar em `kpis.js` sem mudar a checagem, o teste de consistência falha.

### ADR-014 — Visual: Pareto sem segundo eixo e cores de status reservadas
- **Contexto:** o Pareto clássico usa um segundo eixo para o % acumulado; gráficos com dois eixos de valor confundem a leitura.
- **Decisão:** o Pareto de ocorrências (K18) mostra as barras ordenadas e o % acumulado no rótulo de cada barra. Verde, amarelo e vermelho só aparecem como semáforo (sempre com ícone e texto) ou na classificação de vencimento; vermelho sempre significa fora da meta. As séries usam uma paleta categórica testada para daltonismo, em versões próprias para o tema claro e o escuro.
- **Consequências:** nenhum gráfico tem dois eixos de valor.

### ADR-015 — Ferramentas e servidor local
- **Contexto:** o ECharts precisa de versão fixada; no Windows, `python -m http.server` pode entregar `.js` como `text/plain`, e o navegador recusa módulos JavaScript assim. O site também precisa funcionar dentro de uma subpasta.
- **Decisão:** ECharts 5.6.0 com versão fixada (inicialmente copiado para `src/assets/vendor/`; depois carregado por CDN, ver ADR-016). `scripts/servidor.py` serve uma pasta com tipos MIME corretos sob `/portifolio/`, como no GitHub Pages; o teste de fumaça usa o mesmo servidor. `dist/` é versionada e o workflow confere que ela é cópia fiel de `src/` antes de publicar. `node --test` exige Node 20 ou mais novo.
- **Consequências:** `python scripts/servidor.py` substitui `python -m http.server` nas instruções.

### ADR-016 — ECharts carregado por CDN com versão fixada
- **Contexto:** a busca de termos proibidos ignora maiúsculas e minúsculas e procura trechos de palavra. Um dos termos curtos aparece dentro do nome em inglês do componente "linha do tempo", que faz parte do núcleo de qualquer build do ECharts 5.6.0 (completa ou "common"). Com a biblioteca copiada em `src/assets/vendor/`, a checagem de docs/08 encontrava esse falso positivo em `src/` e `dist/`.
- **Decisão (autor, 09/11/2026):** remover a cópia local e carregar o ECharts de `https://cdn.jsdelivr.net/npm/echarts@5.6.0/dist/echarts.min.js`, com versão fixada e verificação de integridade (atributo `integrity` SHA-384, igual ao do arquivo antes versionado). Isso substitui, para o ECharts, a regra do CLAUDE.md de copiar a biblioteca para `src/assets/vendor/`.
- **Alternativas:** manter a cópia local e excluir `vendor/` da checagem (descartada pelo autor); alterar o arquivo minificado da biblioteca (frágil).
- **Consequências:** 0 ocorrências de termos proibidos em todos os arquivos versionados, sem exceção. As páginas de BI e o teste de fumaça precisam de acesso à internet para carregar os gráficos; se o CDN estiver fora do ar, os gráficos não aparecem. A integridade impede que uma versão alterada seja executada.

### ADR-017 — Site abre direto do disco (file://)
- **Contexto:** abrindo uma página com duplo clique (`file:///...`), o navegador bloqueia módulos JavaScript (`type="module"`) e a leitura de JSON por `fetch`; a página ficava parada em "Carregando dados…". A condição de pronto pede que as páginas abram a partir de `dist/index.html`.
- **Decisão:** os arquivos de `src/js/` passam a ser scripts clássicos, carregados em ordem com `defer`, que publicam suas funções no objeto global `Aurora` (ex.: `Aurora.kpis.k01_otd`); continua havendo uma única implementação de cada KPI em `kpis.js`. O gerador grava, para cada base, além do `.json`, um `.js` com o mesmo conteúdo que registra os dados em `globalThis.AURORA_DADOS`; `src/js/dados.js` carrega esses arquivos por `<script>`. `dist/` leva só os `.js` de dados. Os testes do Node carregam os mesmos scripts com `tests/apoio/aurora.mjs`.
- **Alternativas:** exigir um servidor local (era o comportamento anterior); juntar tudo num único arquivo por página com uma etapa de build (contraria o "sem build obrigatório").
- **Consequências:** o site funciona por duplo clique, por servidor local e no GitHub Pages; o teste de fumaça cobre `file://` em `dist/` e `src/` com limite de 3 s para os KPIs (medido: 1,0 a 1,4 s). `src/dados/` dobra de tamanho no repositório (os `.json` ficam para os testes e para quem quiser usar os dados).

### ADR-018 — BI 6 Contencioso e Indenizações
- **Contexto:** o autor pediu um BI de contencioso (*litigation*) e aprovou em 09/11/2026 a proposta de KPIs K24 a K30, com meta de 97% para a taxa de êxito (K26).
- **Decisão:** escopo só de processos ligados à operação (avaria, extravio, atraso), sem o trabalhista, para que o BI se ligue aos outros: as unidades e os clientes ofensores de OTD abrem mais processos e perdem mais (`cenario.contencioso` em `config.yaml`). Os processos começam até 365 dias antes do histórico, para formar estoque. A provisão (K28) é uma foto na data de referência, pois a base não guarda histórico de provisão. A base é gerada por último, para que a mesma semente mantenha idênticas as bases dos BIs 1 a 5.
- **Alternativas:** incluir o trabalhista (não se liga à operação dos outros BIs); guardar provisão por mês (mais volume sem ganho para o portfólio).
- **Consequências:** 7 páginas e 30 KPIs; o K24 recebeu do autor a meta de 75% do nível atual: ≤ 13,0 processos por 10 mil remessas, tolerância amarela de 2,0 (P06 resolvida).

### ADR-019 — Página do sistema TMS Mark Solution
- **Data:** 20/11/2026, decisão do autor.
- **Contexto:** o autor construiu um TMS completo (FastAPI, PostgreSQL, 255 testes) em repositório privado e quer mostrá-lo no mesmo portfólio, de forma testável por recrutadores.
- **Decisão:** nova página `paginas/tms_mark_solution.html`, fora da série de BIs (não usa `kpis.js` nem ECharts): case do sistema e uma demonstração que roda no navegador, com dados gerados por semente fixa sobre a rede da Aurora Log (CDs de `dim_unidades`, clientes de `dim_clientes`) e "hoje" igual à `data_referencia` do config. Pessoas e veículos só por código (MT0001, VE001), transportadoras por código (FN01), sem nomes nem documentos. Gráficos em SVG com os tokens `--serie-*` do site; formatação pelas funções de `formato.js`. Mapa do site ganha `PROJETOS`; o topo lista o TMS depois dos BIs e a página inicial mostra o cartão "Sistema completo".
- **Alternativas:** página externa (artifact) com link no README; incluir o TMS como BI 7 (não é um BI e não tem KPIs da Aurora Log).
- **Consequências:** 8 páginas; a publicação da página do TMS segue a pendência P02 (o sistema também foi inspirado num app interno).

### ADR-020 — Caso "Teste técnico em Power BI"
- **Data:** 16/12/2026, decisão do autor.
- **Contexto:** o autor fez um BI em Power BI para um teste técnico (vaga de Analista de Processos – Power BI) e quer mostrá-lo no portfólio. Os dados são do teste (startup fictícia de produtos próximos ao vencimento), não da Aurora Log.
- **Decisão:** nova página `paginas/caso_teste_tecnico_powerbi.html`, fora da série de BIs (não usa `kpis.js`): case + versão web das 6 páginas do Power BI, com KPIs recalculados no navegador a partir da base tratada do projeto de origem (`dados/caso_tt.js`, gerado por `exportar_portfolio.py` daquele projeto). O mapa do site ganha `CASOS`; o topo lista o caso depois do TMS e a página inicial mostra a seção "Teste técnico em Power BI". Aviso fixo "Informações fictícias — objeto de teste técnico" no topo da página e no rodapé (também no Power BI original). O nome da empresa do teste não aparece (regra de anonimização); clientes e fornecedores seguem por código. As descrições de produtos são as da base do teste, com 3 ajustes de texto em 6 delas para passar na checagem de anonimização (uma marca de terceiros retirada e 2 palavras que continham um termo da lista; regra `AJUSTES_DESCRICAO` em `exportar_portfolio.py`). Pelo mesmo motivo, a página formata números com uma função própria, sem `Intl.NumberFormat` (mesmo resultado, conferido em 1,2 milhão de valores).
- **Alternativas:** publicar o .pbix (traz identidade visual e nome da empresa do teste); página externa.
- **Consequências:** 9 páginas; publicação sujeita à pendência P07.

## Pendências
| ID | Pendência | Bloqueia a Fase 1? |
|---|---|---|
| P01 | Prazo da primeira versão e da publicação: [A DEFINIR] | Não |
| P02 | Confirmar com o empregador se a publicação de BIs inspirados nos internos é permitida: [A DEFINIR] | Não bloqueia o código; bloqueia a publicação |
| P03 | Revisão do autor das regras de borda do ADR-007 e das decisões do ADR-006, ADR-011 e ADR-012 | Não |
| P04 | Conferir manualmente que os nomes fictícios de clientes de `config/config.yaml` não coincidem com marcas conhecidas (docs/08). Busca na web feita em 09/11/2026 (resultado abaixo). Por decisão do autor, CL04 e CL06 foram renomeados; resta a conferência final do autor antes de publicar | Não bloqueia o código; bloqueia a publicação |
| P05 | ~~Falso positivo de anonimização no ECharts local~~ — resolvida em 09/11/2026: ECharts por CDN (ADR-016) | Não |
| P06 | ~~Meta da litigiosidade (K24)~~ — resolvida em 09/11/2026: ≤ 13,0 processos por 10 mil remessas, 75% do nível de 17,4 (decisão do autor) | Não |
| P07 | Confirmar que a empresa do teste técnico não se opõe à publicação do caso (dados e enunciado do teste) | Não bloqueia o código; bloqueia a publicação do caso |

### Resultado da busca da P04 (09/11/2026)
Busca na web por cada nome entre aspas. Nenhum dos 15 nomes aparece como empresa com o nome exato. As marcas reais semelhantes não são citadas aqui, para não entrarem no repositório.

| Cliente | Achado | Risco |
|---|---|---|
| CL04 (antes "Eletro Âmbar") | Parte do nome antigo coincidia com uma grande empresa real do setor de energia | Alto, por ser ofensor de OTD. **Renomeado para "Eletro Seriema"** (nome da ave; a busca não achou empresa com esse nome) |
| CL06 (antes "Moda Girassol") | Existia uma marca real de roupas com a palavra do nome antigo | Médio, por ser ofensor de OTD. **Renomeado para "Moda Seriguela"** (nome da fruta; a busca não achou empresa com esse nome) |
| CL03 Loja Tucano | Existe uma marca real de bolsas e acessórios com a palavra principal do nome | Baixo |
| CL05 Botica Serena | "Botica" também é nome de linha de uma marca real de cosméticos | Baixo |
| Demais 11 | Só coincidências genéricas (palavras comuns, lugares, produtos) | Baixo |

A troca mudou apenas `config/config.yaml` e `dim_clientes`; os códigos CL01 a CL15, o cenário e os demais dados continuaram idênticos.

