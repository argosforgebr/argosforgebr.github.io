"""Gera os dados FICTÍCIOS do painel de demonstração Comercial da Argos Forge.

Mesma empresa inventada dos painéis de RH e Financeiro: o faturamento de cada mês é a receita
de gerar_rh.py. Empresa de serviços (escritório) que vende para outras empresas.
Nenhum dado real: vendedores e clientes são inventados. Semente fixa.

Histórias de propósito:
  1. Conversão cai e o ciclo de vendas aumenta de mar a jun/2026 (saída de vendedores, vinda do RH).
  2. Dois vendedores contratados em abr/2026 ainda abaixo de 80% da meta individual.
  3. Concentração: um cliente grande (C-014) cresce em 2026 e os 5 maiores passam do limite de 40%.
  4. Dezembro em andamento: a projeção indica que a meta do mês não será batida.

Uso:  python dados/gerar_comercial.py   ->  grava paineis/comercial/dados.js
"""
import json
import random
import sys
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import gerar_rh  # noqa: E402

rnd = random.Random(33)
DATA_REFERENCIA = date(2026, 12, 14)          # mesma "data de hoje" do painel Financeiro
FERIADOS = {date(2026, 12, 25)}
METAS = {"atingimento": 100.0, "conversao": 25.0, "ciclo": 40, "concentracao_top5": 40.0, "cobertura_pipeline": 1.5}
ETAPAS = [("Qualificação", 0.10), ("Proposta enviada", 0.30), ("Negociação", 0.60), ("Fechamento", 0.85)]

# nome, peso na carteira, desempenho, início, fim (meses "AAAA-MM"; None = ativo)
VENDEDORES = [
    ("Ana Ribeiro",    1.25, 1.22, None, None),
    ("Bruno Carvalho", 1.00, 1.00, None, None),
    ("Camila Torres",  1.00, 1.06, None, None),
    ("Diego Martins",  1.00, 0.95, None, None),
    ("Elisa Rocha",    0.90, 1.02, None, None),
    ("Felipe Nunes",   0.90, 0.91, None, None),
    ("Igor Alves",     0.90, 1.00, None, "2026-03"),
    ("Juliana Prado",  0.90, 1.04, None, "2026-03"),
    ("Gabriela Lima",  0.90, None, "2026-04", None),   # nova: desempenho cresce aos poucos
    ("Henrique Souza", 0.90, None, "2026-04", None),
]


def base_mes(i, m):
    """Mesma tendência de receita do gerar_rh, sem o ruído: serve de base para a meta."""
    return 4_150_000 * (1.008 ** i) * {12: 1.12, 1: 0.90, 2: 0.95}.get(m, 1.0)


def gerar():
    rh = gerar_rh.gerar()
    meses = rh["meses"]
    # clientes: 60 empresas com pesos de curva de Pareto, códigos embaralhados
    codigos = [f"C-{n:03d}" for n in range(1, 61)]
    rnd.shuffle(codigos)
    codigos.remove("C-014")
    codigos.insert(3, "C-014")                       # o 4º maior, que vai crescer (história 3)
    pesos = {c: (1 / (k + 8) ** 1.6) * rnd.uniform(0.9, 1.1) for k, c in enumerate(codigos)}

    linhas = []
    for i, mes in enumerate(meses):
        ano, m = int(mes[:4]), int(mes[5:])
        fat = rh["receita"][mes]
        meta = base_mes(i, m) * 1.005
        crise = ano == 2026 and 3 <= m <= 6                                   # história 1
        ticket = 26_500 * (1.004 ** i) * rnd.uniform(0.95, 1.05)
        vendas = round(fat / ticket)
        conv = (25.5 + rnd.uniform(-1.5, 1.5)) - ({3: 4.0, 4: 6.5, 5: 6.0, 6: 3.0}.get(m, 0) if ano == 2026 else 0)
        oport = round(vendas / (conv / 100))
        propostas = round(oport * rnd.uniform(0.52, 0.58))
        contatos = round(oport * rnd.uniform(3.0, 3.4))
        ciclo = 36 + rnd.uniform(-3, 3) + (11 if crise else 0)

        # carteira de clientes no mês
        cresc = 1.0 + max(0, i - 12) * 0.15                                 # C-014 cresce a partir de dez/2025
        bruto = {c: p * rnd.uniform(0.88, 1.12) * (cresc if c == "C-014" else 1.0) for c, p in pesos.items()}
        tot = sum(bruto.values())
        clientes = {c: round(fat * v / tot, 2) for c, v in bruto.items()}

        # vendedores ativos no mês
        ativos = []
        for nome, peso, desemp, ini, fim in VENDEDORES:
            if (ini and mes < ini) or (fim and mes > fim):
                continue
            if desemp is None:                                                # rampa dos novos (história 2)
                meses_casa = (ano - 2026) * 12 + m - 4
                desemp = min(0.80, 0.45 + 0.045 * meses_casa)
            ativos.append((nome, peso, desemp * rnd.uniform(0.94, 1.06)))
        soma_p = sum(p for _, p, _ in ativos)
        soma_pd = sum(p * d for _, p, d in ativos)
        vendedores = [{"nome": n, "faturamento": round(fat * p * d / soma_pd, 2), "meta": round(meta * p / soma_p, 2)} for n, p, d in ativos]

        # pipeline (negócios em aberto) no fim do mês
        cobertura = rnd.uniform(1.55, 1.85) - (0.25 if crise else 0) - (0.12 if (ano, m) == (2026, 11) else 0)
        pipe_total = meta * cobertura
        partes = [0.38, 0.30, 0.20, 0.12]
        pipeline = []
        for (etapa, prob), parte in zip(ETAPAS, partes):
            v = pipe_total * parte * rnd.uniform(0.9, 1.1)
            pipeline.append({"etapa": etapa, "probabilidade": prob, "valor": round(v, 2), "qtd": max(1, round(v / (ticket * 1.6)))})

        linhas.append({"mes": mes, "faturamento": round(fat, 2), "meta": round(meta, 2), "vendas": vendas, "ticket": round(fat / vendas, 2),
                       "funil": {"contatos": contatos, "oportunidades": oport, "propostas": propostas, "fechadas": vendas},
                       "ciclo_dias": round(ciclo, 1), "pipeline": pipeline, "vendedores": vendedores, "clientes": clientes})

    # dezembro em andamento: faturamento diário até a véspera da data de referência (história 4)
    d, dias_uteis = date(2026, 12, 1), []
    while d.month == 12:
        if d.weekday() < 5 and d not in FERIADOS:
            dias_uteis.append(d)
        d += timedelta(days=1)
    meta_dez = base_mes(len(meses), 12) * 1.005
    ritmo = meta_dez / len(dias_uteis) * 0.93
    diario = [{"dia": x.isoformat(), "valor": round(ritmo * rnd.uniform(0.75, 1.25), 2)} for x in dias_uteis if x < DATA_REFERENCIA]

    return {"empresa": "Empresa Demonstração (fictícia)", "gerado_por": "dados/gerar_comercial.py (semente 33)",
            "data_referencia": DATA_REFERENCIA.isoformat(), "meses": meses, "metas": METAS, "linhas": linhas,
            "mes_atual": {"mes": "2026-12", "meta": round(meta_dez, 2), "dias_uteis": [x.isoformat() for x in dias_uteis], "diario": diario}}


if __name__ == "__main__":
    destino = Path(__file__).resolve().parents[1] / "paineis" / "comercial" / "dados.js"
    destino.parent.mkdir(parents=True, exist_ok=True)
    d = gerar()
    destino.write_text("// Dados FICTÍCIOS gerados por dados/gerar_comercial.py. Não editar à mão.\nwindow.DADOS_COM = "
                       + json.dumps(d, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
    print(f"ok: {len(d['linhas'])} meses -> {destino}")
