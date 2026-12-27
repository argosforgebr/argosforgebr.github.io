"""Gera os dados FICTÍCIOS do painel de demonstração de RH da Argos Forge.

Empresa inventada, 6 áreas, 24 meses (dez/2024 a nov/2026), números mensais agregados por área.
Nenhum dado de pessoa real. Semente fixa: rodar de novo gera exatamente os mesmos números.

Histórias de propósito (para o painel ter o que mostrar):
  1. Operações: pico de horas extras em out/nov de 2026.
  2. Comercial: onda de pedidos de demissão de mar a mai de 2026.
  3. Todas as áreas: absenteísmo sobe no inverno (jun/jul).
  4. Controles do DP: 9 pessoas com férias perto do limite em nov/2026, 4 delas em Operações.

Uso:  python dados/gerar_rh.py   ->  grava paineis/rh/dados.js
"""
import json
import random
from datetime import date, timedelta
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
# Horas extras não têm meta: o painel mostra horas e reais e destaca a alta em relação aos meses anteriores.
METAS = {"rotatividade": 2.0, "absenteismo": 3.0, "custo_receita": 40.0,
         "tempo_contratar": 30, "saidas_90": 10.0}


def meses():
    a, m = 2024, 12
    for _ in range(24):
        yield f"{a}-{m:02d}"
        m += 1
        if m == 13:
            a, m = a + 1, 1


# Férias perto do limite no fechamento do último mês, por área: prazo em até 30, 31 a 60 e 61 a 90 dias.
FERIAS_FINAL = {"Administrativo": (0, 1, 0), "Comercial": (0, 1, 1), "Financeiro": (0, 0, 1),
                "Operações": (1, 1, 2), "TI": (0, 0, 1), "RH": (0, 0, 0)}


def controles_dp(lista, linhas):
    """Acrescenta em cada linha (mês e área) as contagens dos controles do DP.

    Sorteio próprio, separado do principal: não altera nenhum outro número. São criados eventos fictícios
    com data de início e fim, e só a CONTAGEM no último dia do mês é gravada (sem nome, tipo ou motivo).
    """
    r = random.Random(2026_12)
    fim_mes = {}
    for mes in lista:
        a, m = int(mes[:4]), int(mes[5:])
        fim_mes[mes] = date(a + m // 12, m % 12 + 1, 1) - timedelta(days=1)
    ultimo = fim_mes[lista[-1]]
    por = {(l["mes"], l["area"]): l for l in linhas}
    for area in AREAS:
        ferias, afast, estab = [], [], []       # (data-limite, dia em que marcou) · (início, fim) · (início, fim)
        for mes in lista:
            l, fim = por[(mes, area)], fim_mes[mes]
            pessoas, ini = l["quadro_fim"], fim.replace(day=1)
            dia = lambda: ini + timedelta(days=r.randrange(fim.day))
            # prazos de férias que terminam neste mês; quase todos marcam antes do limite
            for _ in range(sum(r.random() < 0.06 for _ in range(pessoas))):
                limite = dia()
                ferias.append((limite, limite - timedelta(days=r.choice([15, 40, 50, 70, 80, 100, 120, 150]))))
            # atestados que passaram de 15 dias: cabem nas horas de ausência do mês (15 dias corridos = cerca de 88 h)
            novos = min(sum(r.random() < 0.007 for _ in range(pessoas)), int(l["horas_ausencia"] * 0.6 // 88))
            for _ in range(novos):
                i = dia()
                afast.append((i, i + timedelta(days=r.randint(30, 150))))
            l["atestados_mais_15"] = novos
            for _ in range(sum(r.random() < 0.004 for _ in range(pessoas))):
                i = dia()
                estab.append((i, i + timedelta(days=r.randint(150, 420))))
        # depois do último fechamento: os prazos sem férias marcadas são os de FERIAS_FINAL
        ferias = [(lim, marcou) for lim, marcou in ferias if lim <= ultimo]
        for (d0, d1), qtd in zip(((1, 30), (31, 60), (61, 90)), FERIAS_FINAL[area]):
            ferias += [(ultimo + timedelta(days=r.randint(d0, d1)), date.max) for _ in range(qtd)]
            for _ in range(sum(r.random() < 0.04 for _ in range(por[(lista[-1], area)]["quadro_fim"]))):    # já marcaram
                ferias.append((ultimo + timedelta(days=r.randint(d0, d1)), ultimo - timedelta(days=r.randint(5, 110))))
        for n, mes in enumerate(lista):
            l, ref = por[(mes, area)], fim_mes[mes]
            faltam = [(lim - ref).days for lim, marcou in ferias if lim > ref and marcou > ref]
            l["ferias_ate_30"] = sum(d <= 30 for d in faltam)
            l["ferias_31_60"] = sum(31 <= d <= 60 for d in faltam)
            l["ferias_61_90"] = sum(61 <= d <= 90 for d in faltam)
            l["afastados"] = sum(i <= ref < f for i, f in afast)
            vigentes = [(f - ref).days for i, f in estab if i <= ref < f]
            l["estabilidades"], l["estabilidades_ate_90"] = len(vigentes), sum(d <= 90 for d in vigentes)
            # experiência de 90 dias: quem entrou dois meses antes e continua, vence nos próximos 30 dias
            if n >= 2:
                saiu = sum(por[(x, area)]["desligados_90_dias"] for x in lista[n - 1:n + 1])
                l["experiencia_ate_30"] = max(0, por[(lista[n - 2], area)]["admissoes"] - saiu)
            else:
                l["experiencia_ate_30"] = None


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
                # sem as horas extras (custo_he): os painéis somam as duas partes
                "custo_pessoal": round(medio * sal * (1 + ENCARGOS + BENEFICIOS), 2),
                "vagas_abertas": max(0, round(random.uniform(0, 2.5) + (2 if area == "TI" else 0))),
                "dias_para_contratar": round(tempo_base * random.uniform(0.8, 1.25), 1) if adm else None,
            })
            quadro[area] = fim
    controles_dp(lista, linhas)
    return {"empresa": "Empresa Demonstração (fictícia)", "gerado_por": "dados/gerar_rh.py (semente 2026)",
            "meses": lista, "areas": list(AREAS), "metas": METAS, "receita": receita, "linhas": linhas}


if __name__ == "__main__":
    destino = Path(__file__).resolve().parents[1] / "paineis" / "rh" / "dados.js"
    dados = gerar()
    destino.write_text("// Dados FICTÍCIOS gerados por dados/gerar_rh.py. Não editar à mão.\nwindow.DADOS_RH = "
                       + json.dumps(dados, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
    print(f"ok: {len(dados['linhas'])} linhas -> {destino}")
