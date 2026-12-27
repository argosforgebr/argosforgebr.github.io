"""Gera os dados FICTÍCIOS do painel de demonstração Financeiro da Argos Forge.

Mesma empresa inventada do painel de RH: a receita e o custo de pessoal vêm de gerar_rh.py,
para os dois painéis contarem a mesma história. Empresa de serviços (escritório).
Nenhum dado real. Semente fixa.

Histórias de propósito:
  1. Margem cai a partir de mai/2026 (reajuste salarial de 5% vindo do RH).
  2. Despesas comerciais estouram o orçamento em out/2026 (campanha de marketing).
  3. Inadimplência sobe de set a nov/2026 (um cliente grande atrasando).
  4. Caixa aperta na semana de 14 a 20/12/2026 (2ª parcela do 13º salário + impostos).

Uso:  python dados/gerar_financeiro.py   ->  grava paineis/financeiro/dados.js
"""
import json
import random
import sys
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import gerar_rh  # noqa: E402

rnd = random.Random(77)
DATA_REFERENCIA = date(2026, 12, 14)   # "hoje" do painel: segunda-feira após o fechamento de novembro

# percentuais sobre a receita bruta (exceto pessoal, que vem do RH)
CATEGORIAS = {
    "Deduções (impostos sobre vendas)": 0.112,
    "Custos dos serviços (terceiros)":  0.090,
    "Pessoal":                          None,
    "Despesas administrativas":         0.085,
    "Despesas comerciais e marketing":  0.040,
    "Ocupação (aluguel e energia)":     0.035,
    "Tecnologia e softwares":           0.025,
    "Depreciação":                      0.010,
    "Despesas financeiras":             0.008,
}
ALIQ_IR_CSLL = 0.34


def gerar():
    rh = gerar_rh.gerar()
    meses = rh["meses"]
    pessoal = {m: sum(l["custo_pessoal"] + l["custo_he"] for l in rh["linhas"] if l["mes"] == m) for m in meses}
    linhas, saldo = [], 2_350_000.0
    for i, mes in enumerate(meses):
        ano, m = int(mes[:4]), int(mes[5:])
        rb = rh["receita"][mes]
        real, orc = {}, {}
        for cat, pct in CATEGORIAS.items():
            if cat == "Pessoal":
                real[cat] = pessoal[mes]
                orc[cat] = pessoal[meses[max(0, i - 1)]] * (1.0 if (ano, m) != (2026, 5) else 1.0) * 1.01
                continue
            v = rb * pct * rnd.uniform(0.93, 1.08)
            if cat.startswith("Despesas comerciais") and (ano, m) == (2026, 10):
                v *= 1.65                                          # história 2
            real[cat] = v
            orc[cat] = rb * pct * (1.0 if cat.startswith("Dedu") else 0.98)
        lair = rb - sum(real.values())
        ir = max(0.0, lair * ALIQ_IR_CSLL)
        lucro = lair - ir
        inad = 3.2 + rnd.uniform(-0.6, 0.6) + ({9: 1.4, 10: 2.6, 11: 3.4}.get(m, 0) if ano == 2026 else 0)   # história 3
        receber = rb * rnd.uniform(0.92, 1.02)                     # carteira a receber no fim do mês
        pmr = receber / rb * 30
        distribuicao = lucro * 0.92                                # retiradas e dividendos mensais
        saldo += lucro + real["Depreciação"] - distribuicao - rb * (inad - 3.2) / 100 * 0.5 + rnd.uniform(-60_000, 60_000)
        linhas.append({
            "mes": mes, "receita_bruta": round(rb, 2),
            "real": {k: round(v, 2) for k, v in real.items()}, "orcado": {k: round(v, 2) for k, v in orc.items()},
            "ir_csll": round(ir, 2), "lucro_liquido": round(lucro, 2), "saldo_caixa": round(saldo, 2),
            "inadimplencia_pct": round(inad, 2), "a_receber": round(receber, 2), "prazo_medio_recebimento": round(pmr, 1),
        })

    # títulos em aberto a partir da data de referência (13 semanas)
    ult = linhas[-1]
    folha_mes = sum(l["folha"] for l in rh["linhas"] if l["mes"] == meses[-1])
    titulos, n = [], 0

    def titulo(tipo, quem, desc, venc, valor):
        nonlocal n
        n += 1
        titulos.append({"id": n, "tipo": tipo, "quem": quem, "descricao": desc, "vencimento": venc.isoformat(), "valor": round(valor, 2)})

    fim = DATA_REFERENCIA + timedelta(weeks=13)
    dia = DATA_REFERENCIA
    while dia < fim:
        if dia.weekday() < 5:
            fator = 0.80 if dia.month == 1 else 1.0
            for _ in range(rnd.randint(1, 3)):
                titulo("receber", f"Cliente C-{rnd.randint(1, 60):03d}", "Serviços prestados", dia, ult["receita_bruta"] / 22 / 2 * rnd.uniform(0.5, 1.5) * fator)
            despesas_dia = ult["receita_bruta"] * 0.25 / 22             # terceiros, administrativas, comerciais, TI
            for _ in range(2):
                titulo("pagar", f"Fornecedor F-{rnd.randint(2, 30):02d}", rnd.choice(["Serviços de terceiros", "Material de escritório", "Manutenção", "Software (assinatura)", "Marketing", "Consultoria"]),
                       dia, despesas_dia / 2 * rnd.uniform(0.5, 1.5))
        if dia.day == 5 or (dia.day in (6, 7) and dia.weekday() == 0):
            if not any(t["descricao"] == "Folha de pagamento" and t["vencimento"][:7] == dia.isoformat()[:7] for t in titulos):
                titulo("pagar", "Colaboradores", "Folha de pagamento", dia, folha_mes)
        if dia.day == 7:
            titulo("pagar", "Governo (FGTS)", "FGTS", dia, folha_mes * 0.08)
        if dia.day == 15:
            titulo("pagar", "Sócios", "Retirada de lucros", dia, ult["lucro_liquido"] * 0.92)
        if dia.day == 10:
            titulo("pagar", "Fornecedor F-01", "Aluguel do escritório", dia, ult["real"]["Ocupação (aluguel e energia)"] * 0.7)
        if dia.day == 20:
            # imposto que cairia no fim de semana é pago no dia útil anterior
            venc = dia - timedelta(days=max(0, dia.weekday() - 4))
            titulo("pagar", "Governo (INSS e IR retido)", "Encargos sobre a folha", venc, folha_mes * 0.28)
            titulo("pagar", "Governo (impostos)", "Impostos sobre vendas", venc, ult["real"]["Deduções (impostos sobre vendas)"])
        if dia == date(2026, 12, 18):
            titulo("pagar", "Colaboradores", "13º salário (2ª parcela)", dia, folha_mes * 0.5)   # história 4
        dia += timedelta(days=1)
    # vencidos (inadimplência por faixa de atraso)
    vencido_total = ult["a_receber"] * ult["inadimplencia_pct"] / 100
    for faixa, (d0, d1), peso in [("1 a 30 dias", (1, 30), 0.38), ("31 a 60 dias", (31, 60), 0.30), ("61 a 90 dias", (61, 90), 0.20), ("mais de 90 dias", (91, 160), 0.12)]:
        partes = rnd.randint(2, 4)
        for _ in range(partes):
            titulo("vencido", f"Cliente C-{rnd.randint(1, 60):03d}", f"Atraso de {faixa}", DATA_REFERENCIA - timedelta(days=rnd.randint(d0, d1)), vencido_total * peso / partes)

    return {"empresa": "Empresa Demonstração (fictícia)", "gerado_por": "dados/gerar_financeiro.py (semente 77)",
            "data_referencia": DATA_REFERENCIA.isoformat(), "meses": meses, "categorias": list(CATEGORIAS),
            "metas": {"margem_liquida": 12.0, "inadimplencia": 4.0, "prazo_medio_recebimento": 30, "saldo_minimo": 3_500_000},
            "linhas": linhas, "titulos": titulos}


if __name__ == "__main__":
    destino = Path(__file__).resolve().parents[1] / "paineis" / "financeiro" / "dados.js"
    destino.parent.mkdir(parents=True, exist_ok=True)
    d = gerar()
    destino.write_text("// Dados FICTÍCIOS gerados por dados/gerar_financeiro.py. Não editar à mão.\nwindow.DADOS_FIN = "
                       + json.dumps(d, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
    print(f"ok: {len(d['linhas'])} meses, {len(d['titulos'])} títulos -> {destino}")
