"""Gera os dados FICTÍCIOS do painel de demonstração de RH da Argos Forge.

Empresa inventada, 6 áreas, 24 meses (dez/2024 a nov/2026), números mensais agregados por área.
Nenhum dado de pessoa real. Semente fixa: rodar de novo gera exatamente os mesmos números.

Histórias de propósito (para o painel ter o que mostrar):
  1. Operações: pico de horas extras em out/nov de 2026.
  2. Comercial: onda de pedidos de demissão de mar a mai de 2026.
  3. Todas as áreas: absenteísmo sobe no inverno (jun/jul).

Uso:  python dados/gerar_rh.py   ->  grava paineis/rh/dados.js
"""
import json
import random
from pathlib import Path

random.seed(2026)

AREAS = {
    # nome: (quadro inicial, salário médio R$, taxa base de HE, tempo base p/ contratar em dias)
    "Administrativo": (22, 4200, 0.030, 24),
    "Comercial":      (38, 5200, 0.040, 30),
    "Financeiro":     (16, 6000, 0.035, 32),
    "Operações":      (74, 3100, 0.055, 21),
    "TI":             (18, 8500, 0.030, 46),
    "RH":             (8,  5000, 0.020, 28),
}
ENCARGOS = 0.50       # INSS patronal, FGTS, RAT/terceiros e provisões de férias e 13º (sobre a folha)
BENEFICIOS = 0.30     # vale-refeição/alimentação, plano de saúde, vale-transporte (sobre a folha)
# custo total = folha x 1,80
HORAS_MES = 176                        # 8 h x 22 dias úteis
METAS = {"rotatividade": 2.0, "absenteismo": 3.0, "he_pct": 5.0, "custo_receita": 40.0,
         "tempo_contratar": 30, "saidas_90": 10.0}


def meses():
    a, m = 2024, 12
    for _ in range(24):
        yield f"{a}-{m:02d}"
        m += 1
        if m == 13:
            a, m = a + 1, 1


def gerar():
    lista = list(meses())
    quadro = {a: v[0] for a, v in AREAS.items()}
    linhas, receita = [], {}
    for i, mes in enumerate(lista):
        ano, m = int(mes[:4]), int(mes[5:])
        # receita da empresa: cresce ~0,8% ao mês, dezembro forte, janeiro fraco
        sazonal = {12: 1.12, 1: 0.90, 2: 0.95}.get(m, 1.0)
        receita[mes] = round(4_150_000 * (1.008 ** i) * sazonal * random.uniform(0.97, 1.03), 2)
        reajuste = 1.05 if (ano, m) >= (2026, 5) else 1.0
        for area, (_, salario, he_base, tempo_base) in AREAS.items():
            ini = quadro[area]
            taxa_saida = 0.012 + random.uniform(-0.004, 0.006)
            if area == "Comercial" and ano == 2026 and 3 <= m <= 5:
                taxa_saida += 0.045                     # história 2
            desl = max(0, round(ini * taxa_saida + random.uniform(-0.4, 0.6)))
            vol = min(desl, round(desl * (0.55 if not (area == "Comercial" and ano == 2026 and 3 <= m <= 5) else 0.85)))
            crescimento = 1 if random.random() < 0.16 else 0
            adm = max(0, desl + crescimento + (1 if random.random() < 0.15 else 0) - (1 if random.random() < 0.1 else 0))
            fim = ini + adm - desl
            medio = (ini + fim) / 2
            desl_90 = sum(1 for _ in range(desl) if random.random() < 0.2)
            plan = medio * HORAS_MES
            abs_taxa = 0.026 + random.uniform(-0.006, 0.008) + (0.022 if m in (6, 7) else 0)   # história 3
            he_taxa = he_base + random.uniform(-0.008, 0.010)
            if area == "Operações" and ano == 2026 and m in (10, 11):
                he_taxa += 0.075                        # história 1
            sal = salario * reajuste
            he_h = plan * he_taxa
            linhas.append({
                "mes": mes, "area": area,
                "quadro_inicio": ini, "quadro_fim": fim, "admissoes": adm,
                "desligamentos": desl, "desligamentos_voluntarios": vol, "desligados_90_dias": desl_90,
                "horas_planejadas": round(plan), "horas_ausencia": round(plan * abs_taxa),
                "horas_extras": round(he_h), "custo_he": round(he_h * (sal / 220) * 1.5, 2),
                "folha": round(medio * sal, 2),
                "encargos": round(medio * sal * ENCARGOS, 2),
                "beneficios": round(medio * sal * BENEFICIOS, 2),
                "custo_pessoal": round(medio * sal * (1 + ENCARGOS + BENEFICIOS), 2),
                "vagas_abertas": max(0, round(random.uniform(0, 2.5) + (2 if area == "TI" else 0))),
                "dias_para_contratar": round(tempo_base * random.uniform(0.8, 1.25), 1) if adm else None,
            })
            quadro[area] = fim
    return {"empresa": "Empresa Demonstração (fictícia)", "gerado_por": "dados/gerar_rh.py (semente 2026)",
            "meses": lista, "areas": list(AREAS), "metas": METAS, "receita": receita, "linhas": linhas}


if __name__ == "__main__":
    destino = Path(__file__).resolve().parents[1] / "paineis" / "rh" / "dados.js"
    dados = gerar()
    destino.write_text("// Dados FICTÍCIOS gerados por dados/gerar_rh.py. Não editar à mão.\nwindow.DADOS_RH = "
                       + json.dumps(dados, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
    print(f"ok: {len(dados['linhas'])} linhas -> {destino}")
