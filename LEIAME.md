# Argos Forge: painéis de gestão

Repositório dos painéis (dashboards) da Argos Forge. Método, indicadores e regras estão na skill `paineis-de-gestao`; o plano do negócio está na skill `argos-forge`.

## Estrutura
- `base/`: o que todos os painéis usam (tema, cores, fontes, formatação brasileira, biblioteca de gráficos).
- `dados/`: geradores de dados FICTÍCIOS (`gerar_rh.py`). Dados de clientes nunca entram no git (`dados/clientes/` é ignorado).
- `paineis/<area>/`: um painel por pasta (`index.html`, `painel.js`, `dados.js`).
- `saidas/`: prints e vídeos gerados (fora do git).

## Painéis
| Painel | Abrir | Indicadores |
|---|---|---|
| RH (demonstração, conjunto C) | `paineis/rh/index.html` (dois cliques) | quadro, rotatividade, absenteísmo, horas extras e custo, custo de pessoal/receita, tempo para contratar, saídas antes de 90 dias |

## Atualizar os dados de demonstração
`python dados/gerar_rh.py` (semente fixa: sempre os mesmos números).
