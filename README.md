# Portfólio de BIs de Logística

Site estático com seis BIs operacionais de logística da **Aurora Log**, uma transportadora de encomendas fictícia, e a demonstração interativa do **TMS Mark Solution**, um sistema de gestão de transporte. Todos os dados são sintéticos, gerados por script com semente fixa.

## BIs
| BI | Pergunta que responde | KPIs |
|---|---|---|
| Indicadores Operacionais | Estamos entregando no prazo e onde está o desvio? | K01 a K06 |
| Piso – Vencimento por Cliente | O que está parado no piso e o que vence primeiro? | K07 a K11 |
| Produção do Dia | A unidade está produzindo o previsto, hora a hora? | K12 a K14 |
| Transporte e Transferências | As viagens saem e chegam no horário? | K15 a K19 |
| SLA de Coletas | Estamos coletando dentro do prazo? | K20 a K23 |
| Contencioso e Indenizações | Quanto estamos perdendo com processos e indenizações, e por quê? | K24 a K30 |

## Sistema
| Projeto | Pergunta que responde | O que mostra |
|---|---|---|
| TMS Mark Solution (`paginas/tms_mark_solution.html`) | Como programar, executar e custear coletas e transferências num só lugar? | Case (problema, solução, arquitetura) e uma demonstração que roda no navegador sobre a rede da Aurora Log: dashboard com filtros e 3 gráficos, consultas de coletas e line-haul, inclusão de line-haul com as regras do sistema, importação em massa tudo ou nada e perfis de acesso. O código do sistema (FastAPI e PostgreSQL) fica em repositório privado. |

Cada BI tem filtros de período, unidade, UF/regional e cliente; o KPI principal mostra meta, comparação com o período anterior e semáforo. Fórmulas em `docs/07_metricas_e_regras.md`.

## Caso
| Projeto | Pergunta que responde | O que mostra |
|---|---|---|
| Teste técnico em Power BI (`paginas/caso_teste_tecnico_powerbi.html`) | Quanto vendemos, quando, o que gira e o que vai vencer? | Versão web do BI feito para um teste técnico (Analista de Processos – Power BI): 6 visões (visão geral, produtos, sazonalidade, operação e validade, clientes, qualidade dos dados), tratamento auditado das bases e racional de construção. Informações fictícias — objeto de teste técnico (ADR-020). |

## Situação
v0.4.0: 9 páginas (inicial + 6 BIs + TMS Mark Solution + caso do teste técnico em Power BI) e 30 KPIs. A v0.3.0 está publicada em https://marconunesjr.github.io/portifolio/; o caso do teste técnico (ADR-020) entra no ar depois da pendência P07.

## Requisitos
- Python 3.12 ou mais novo
- Node.js 20 ou mais novo (para `node --test`)

```
python -m venv .venv
.venv\Scripts\activate            # Windows (no Linux/macOS: source .venv/bin/activate)
pip install -r requirements.txt
python -m playwright install chromium
```

## Como rodar
```
python etl/gerar_dados.py         # gera os JSON sintéticos em src/dados/ e roda as checagens de docs/08
python scripts/montar_dist.py     # copia src/ para dist/
python scripts/servidor.py        # opcional: serve dist/ em http://127.0.0.1:8000/portifolio/, como no GitHub Pages
```
Para ver o site, basta abrir `dist/index.html` (ou `src/index.html`) com duplo clique: as páginas funcionam direto do disco, sem servidor, e mostram os KPIs em cerca de 1 a 1,5 s. O servidor é opcional e imita o endereço com subpasta do GitHub Pages; use `scripts/servidor.py` em vez de `python -m http.server`, que no Windows pode entregar `.js` com o tipo errado.

## Como testar
```
python -m pytest                  # calendário, qualidade dos dados, reprodutibilidade, anonimização e fumaça das 9 páginas
npm test                          # um teste por KPI, com casos de borda
ruff check .                      # qualidade do código Python
```
As páginas de BI carregam o ECharts 5.6.0 do CDN jsDelivr (com verificação de integridade), então o site e o teste de fumaça precisam de internet. O teste de anonimização lê `referencias/termos_proibidos.txt`, que fica fora do Git; sem o arquivo ele é pulado. Depois de mudar qualquer arquivo de `src/`, rode `python scripts/montar_dist.py` antes de fazer commit: o workflow confere que `dist/` é cópia fiel de `src/`.

## Estrutura
```
config/config.yaml     parâmetros (datas, semente, metas, faixas, cenário dos dados)
etl/                   gerador, calendário, dicionário de dados e checagens de qualidade
src/                   site: index.html, paginas/, css/, js/ (kpis.js, calendario.js, filtros.js...), dados/
dist/                  cópia de src/ publicada no GitHub Pages
scripts/               montagem de dist/ e servidor local
tests/                 pytest, node --test e dados de referência dos KPIs
docs/                  documentação de negócio e técnica; decisões em docs/decisoes.md
```

## Publicação no GitHub Pages
Repositório: https://github.com/marconunesjr/portifolio. Endereço previsto: https://marconunesjr.github.io/portifolio/.

1. Resolver as pendências P02 (autorização do empregador) e P04 (nomes de clientes) de `docs/decisoes.md`.
2. Juntar o trabalho ao ramo `main` e fazer o push: `git push origin main`.
3. No GitHub, em Settings → Pages, escolher **GitHub Actions** como fonte.
4. O workflow `.github/workflows/pages.yml` roda os testes dos KPIs, confere `dist/` e publica a pasta. Acompanhe na aba Actions e abra o endereço acima.

Todos os caminhos do site são relativos, por isso ele funciona dentro da subpasta `/portifolio/`.

## Documentação
A pasta `docs/` traz visão geral, requisitos, bases de dados, arquitetura, plano, dicionário de dados, métricas e qualidade. As decisões e pendências estão em `docs/decisoes.md`; o histórico de versões, em `CHANGELOG.md`.

## Aviso
Empresa, clientes, unidades, pessoas e números são fictícios. Qualquer semelhança com organizações reais é coincidência.
