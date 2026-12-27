# Argos Forge: painéis de gestão

Repositório dos painéis (dashboards) da Argos Forge. Método, indicadores e regras estão na skill `paineis-de-gestao`; o plano do negócio está na skill `argos-forge`.

## Estrutura
- `base/`: o que todos os painéis usam (tema, cores, fontes, formatação brasileira, biblioteca de gráficos).
- `dados/`: geradores de dados FICTÍCIOS (`gerar_rh.py`, `gerar_financeiro.py`, `gerar_comercial.py`). Dados de clientes nunca entram no git (`dados/clientes/` é ignorado).
- `paineis/<area>/`: um painel por pasta (`index.html`, `painel.js`, `dados.js`).
- `saidas/`: prints e vídeos gerados (fora do git).

## Painéis
| Painel | Abrir | Indicadores |
|---|---|---|
| Comercial (demonstração, conjunto D) | `paineis/comercial/index.html` | faturamento × meta, projeção do mês em andamento, vendas, ticket médio, conversão e funil, pipeline por etapa, ranking de vendedores, curva ABC e concentração de clientes |
| Financeiro (demonstração, conjunto C) | `paineis/financeiro/index.html` | receita, lucro e margem, saldo e fluxo de caixa projetado (13 semanas), contas da semana, inadimplência por faixa, orçado × realizado, DRE em cascata |
| RH (demonstração, conjunto C) | `paineis/rh/index.html` (dois cliques) | quadro de pessoal, rotatividade, taxa de absenteísmo, horas extras (em horas e em reais), custo com pessoal sobre a receita (com horas extras), tempo para contratar, saídas antes de 90 dias; controles do DP (férias perto do limite, afastamentos, estabilidades vigentes e experiência a vencer) |

## Atualizar os dados de demonstração
`python dados/gerar_rh.py`, `python dados/gerar_financeiro.py` e `python dados/gerar_comercial.py` (semente fixa: sempre os mesmos números). O Financeiro e o Comercial usam a receita do RH: é a mesma empresa fictícia nos três painéis.
