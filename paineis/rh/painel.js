// Painel de RH (conjunto C: visão completa). Fórmulas conforme a skill paineis-de-gestao (indicadores.md).
(() => {
  const D = window.DADOS_RH, { fmt, cores, base, eixoCat, eixoVal, grafico } = AF;
  const M = D.metas;
  document.getElementById("simbolo").innerHTML = AF.simbolo;

  // ---------- filtros ----------
  const fMes = document.getElementById("f-mes"), fArea = document.getElementById("f-area");
  const ultimos12 = D.meses.slice(-12);
  ultimos12.slice().reverse().forEach((m) => fMes.add(new Option(fmt.mesLongo(m), m)));
  fArea.add(new Option("Todas as áreas", ""));
  D.areas.forEach((a) => fArea.add(new Option(a, a)));

  // ---------- cálculos ----------
  const linhas = (mes, area) => D.linhas.filter((l) => l.mes === mes && (!area || l.area === area));
  const soma = (ls, c) => ls.reduce((s, l) => s + (l[c] || 0), 0);
  const idx = (mes) => D.meses.indexOf(mes);
  function indicadores(mes, area) {
    const L = linhas(mes, area);
    const ini = soma(L, "quadro_inicio"), fim = soma(L, "quadro_fim"), medio = (ini + fim) / 2;
    const adm = soma(L, "admissoes"), desl = soma(L, "desligamentos"), plan = soma(L, "horas_planejadas");
    // tempo para contratar: média ponderada pelas admissões
    const comTempo = L.filter((l) => l.dias_para_contratar != null);
    const pesos = soma(comTempo, "admissoes");
    const tempo = pesos ? comTempo.reduce((s, l) => s + l.dias_para_contratar * l.admissoes, 0) / pesos : null;
    // saídas antes de 90 dias: janela de 3 meses (números mensais são pequenos demais)
    const i = idx(mes), janela = D.meses.slice(Math.max(0, i - 2), i + 1);
    const L3 = D.linhas.filter((l) => janela.includes(l.mes) && (!area || l.area === area));
    const adm3 = soma(L3, "admissoes");
    return {
      quadro: fim,
      rotatividade: medio ? ((adm + desl) / 2) / medio * 100 : 0,
      absenteismo: plan ? soma(L, "horas_ausencia") / plan * 100 : 0,
      he_pct: plan ? soma(L, "horas_extras") / plan * 100 : 0,
      he_horas: soma(L, "horas_extras"), custo_he: soma(L, "custo_he"),
      custo_pessoal: soma(L, "custo_pessoal"),
      folha: soma(L, "folha"), encargos: soma(L, "encargos"), beneficios: soma(L, "beneficios"),
      custo_receita: soma(L, "custo_pessoal") / D.receita[mes] * 100,
      tempo_contratar: tempo,
      saidas_90: adm3 ? soma(L3, "desligados_90_dias") / adm3 * 100 : 0,
      admissoes: adm, desligamentos: desl, voluntarios: soma(L, "desligamentos_voluntarios"),
      vagas: soma(L, "vagas_abertas"),
    };
  }

  // ---------- cartões ----------
  // menorMelhor: true quando cair é bom (rotatividade, absenteísmo...)
  const CARTOES = [
    { id: "quadro", rotulo: "Quadro de pessoal", f: (v) => fmt.int(v), un: "pessoas", menorMelhor: null },
    { id: "rotatividade", rotulo: "Rotatividade", f: (v) => fmt.pct(v), meta: M.rotatividade, menorMelhor: true },
    { id: "absenteismo", rotulo: "Absenteísmo", f: (v) => fmt.pct(v), meta: M.absenteismo, menorMelhor: true },
    { id: "he_pct", rotulo: "Horas extras", f: (v) => fmt.pct(v), meta: M.he_pct, menorMelhor: true, extra: (k) => fmt.reaisCurto(k.custo_he) + " no mês" },
    { id: "custo_receita", rotulo: "Custo de pessoal / receita", f: (v) => fmt.pct(v), meta: M.custo_receita, menorMelhor: true, extra: (k) => fmt.reaisCurto(k.custo_pessoal) },
    { id: "tempo_contratar", rotulo: "Tempo para contratar", f: (v) => v == null ? "—" : fmt.int(v), un: "dias", meta: M.tempo_contratar, menorMelhor: true },
    { id: "saidas_90", rotulo: "Saídas antes de 90 dias", f: (v) => fmt.pct(v), meta: M.saidas_90, menorMelhor: true, extra: () => "últimos 3 meses" },
  ];
  function seta(atual, anterior, menorMelhor, ehPct) {
    if (atual == null || anterior == null) return "";
    const dif = atual - anterior;
    if (Math.abs(dif) < (ehPct ? 0.05 : 0.5)) return `<span class="igual">= igual ao mês anterior</span>`;
    const sobe = dif > 0, cls = menorMelhor == null ? "igual" : (sobe === menorMelhor ? (sobe ? "sobe-ruim" : "desce-ruim") : (sobe ? "sobe-bom" : "desce-bom"));
    const txt = ehPct ? fmt.dec(Math.abs(dif)) + " p.p." : fmt.int(Math.abs(dif));
    return `<span class="${cls}">${sobe ? "▲" : "▼"} ${txt} vs mês anterior</span>`;
  }
  function desenharCartoes(mes, area) {
    const k = indicadores(mes, area), i = idx(mes), kAnt = i > 0 ? indicadores(D.meses[i - 1], area) : null;
    const serie = (id) => D.meses.slice(Math.max(0, i - 11), i + 1).map((m) => indicadores(m, area)[id]);
    const el = document.getElementById("kpis"); el.innerHTML = "";
    CARTOES.forEach((c) => {
      const v = k[c.id], ehPct = c.id !== "quadro" && c.id !== "tempo_contratar";
      const fora = c.meta != null && v != null && (c.menorMelhor ? v > c.meta : v < c.meta);
      const div = document.createElement("div");
      div.className = "kpi" + (fora ? " alerta" : "");
      div.innerHTML = `<div class="rotulo">${c.rotulo}</div>
        <div class="valor">${ehPct ? c.f(v).replace("%", '<span class="pc">%</span>') : c.f(v)}${c.un ? `<small>${c.un}</small>` : ""}</div>
        <div class="comp">${seta(v, kAnt && kAnt[c.id], c.menorMelhor, ehPct)}</div>
        <div class="comp">${c.meta != null ? `<span class="meta">meta ${ehPct ? fmt.pct(c.meta) : fmt.int(c.meta) + " " + (c.un || "")}</span>` : ""}${c.extra ? `<span class="meta">· ${c.extra(k)}</span>` : ""}</div>
        <div class="mini" id="mini-${c.id}"></div>`;
      el.appendChild(div);
      const g = echarts.init(div.querySelector(".mini"));
      g.setOption({ grid: { left: 0, right: 0, top: 2, bottom: 2 }, xAxis: { type: "category", show: false }, yAxis: { type: "value", show: false, scale: true },
        series: [{ type: "line", data: serie(c.id), smooth: true, symbol: "none", lineStyle: { width: 2, color: fora ? cores.ruim : cores.ciano },
          areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: (fora ? cores.ruim : cores.ciano) + "55" }, { offset: 1, color: "transparent" }]) } }] });
    });
  }

  // ---------- gráficos ----------
  const gCusto = grafico("g-custo"), gComp = grafico("g-comp"), gRot = grafico("g-rot"), gHe = grafico("g-he"), gMov = grafico("g-mov"), gAbs = grafico("g-abs");
  function desenharGraficos(mes, area) {
    const i = idx(mes), janela = D.meses.slice(Math.max(0, i - 11), i + 1);
    const ks = janela.map((m) => indicadores(m, area));
    gRot.setOption({ ...base(), legend: { show: false },
      xAxis: eixoCat(janela.map(fmt.mes)), yAxis: eixoVal((v) => fmt.dec(v) + "%"),
      tooltip: { ...base().tooltip, valueFormatter: (v) => fmt.pct(v) },
      series: [{ name: "Rotatividade", type: "line", data: ks.map((k) => +k.rotatividade.toFixed(2)), smooth: true, symbolSize: 7,
        lineStyle: { width: 3, color: cores.ciano }, itemStyle: { color: cores.ciano },
        areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: "#3CC8FF40" }, { offset: 1, color: "transparent" }]) },
        markLine: { symbol: "none", silent: true, label: { formatter: "meta " + fmt.pct(M.rotatividade), color: cores.suave, position: "insideEndTop" }, lineStyle: { type: "dashed", color: cores.atencao }, data: [{ yAxis: M.rotatividade }] } }] }, true);

    const PARTES = [["folha", "Folha (salários)", cores.azul], ["encargos", "Encargos", cores.ciano], ["beneficios", "Benefícios", cores.lilas]];
    gCusto.setOption({ ...base(), xAxis: eixoCat(janela.map(fmt.mes)), yAxis: eixoVal((v) => fmt.reaisCurto(v)),
      tooltip: { ...base().tooltip, valueFormatter: (v) => fmt.reais(v) },
      series: PARTES.map(([c, n, cor], j) => ({ name: n, type: "bar", stack: "custo", data: ks.map((k) => Math.round(k[c])), itemStyle: { color: cor, borderRadius: j === 2 ? [4, 4, 0, 0] : 0 },
        label: j === 2 ? { show: true, position: "top", color: cores.suave, fontSize: 11, formatter: (p) => fmt.reaisCurto(ks[p.dataIndex].custo_pessoal) } : { show: false } })) }, true);
    const k0 = ks[ks.length - 1];
    document.getElementById("custo-total-mes").textContent = "Total de " + fmt.reais(k0.custo_pessoal) + " em " + fmt.mesLongo(mes);
    gComp.setOption({ ...base(), legend: { bottom: 0, left: "center", textStyle: { color: cores.suave } },
      tooltip: { trigger: "item", backgroundColor: "#0b1222", borderColor: cores.borda, textStyle: { color: "#fff" }, formatter: (p) => `${p.name}<br>${fmt.reais(p.value)} (${fmt.pct(p.percent)})` },
      series: [{ type: "pie", radius: ["48%", "72%"], center: ["50%", "44%"], itemStyle: { borderColor: "#0F1626", borderWidth: 3 },
        label: { color: "#fff", formatter: (p) => fmt.pct(p.percent, 0) }, data: PARTES.map(([c, n, cor]) => ({ name: n, value: Math.round(k0[c]), itemStyle: { color: cor } })) }] }, true);

    const porArea = D.areas.filter((a) => !area || a === area).map((a) => ({ a, k: indicadores(mes, a) }));
    const heOrd = porArea.slice().sort((x, y) => x.k.he_pct - y.k.he_pct);
    gHe.setOption({ ...base(), legend: { show: false }, grid: { ...base().grid, right: 70 },
      xAxis: eixoVal((v) => fmt.dec(v, 0) + "%"), yAxis: eixoCat(heOrd.map((x) => x.a)),
      tooltip: { ...base().tooltip, trigger: "item", formatter: (p) => `${p.name}<br>${fmt.pct(p.value)} das horas · ${fmt.reais(heOrd[p.dataIndex].k.custo_he)}` },
      series: [{ type: "bar", data: heOrd.map((x) => ({ value: +x.k.he_pct.toFixed(2), itemStyle: { color: x.k.he_pct > M.he_pct ? cores.ruim : cores.azul, borderRadius: [0, 6, 6, 0] } })),
        barWidth: "58%", label: { show: true, position: "right", color: cores.suave, formatter: (p) => fmt.reaisCurto(heOrd[p.dataIndex].k.custo_he) },
        markLine: { symbol: "none", silent: true, label: { show: false }, lineStyle: { type: "dashed", color: cores.atencao }, data: [{ xAxis: M.he_pct }] } }] }, true);

    gMov.setOption({ ...base(), xAxis: eixoCat(janela.map(fmt.mes)), yAxis: eixoVal((v) => v),
      series: [
        { name: "Admissões", type: "bar", data: ks.map((k) => k.admissoes), itemStyle: { color: cores.azul, borderRadius: [4, 4, 0, 0] } },
        { name: "Desligamentos", type: "bar", data: ks.map((k) => k.desligamentos), itemStyle: { color: cores.lilas, borderRadius: [4, 4, 0, 0] } }] }, true);

    const absOrd = porArea.slice().sort((x, y) => x.k.absenteismo - y.k.absenteismo);
    gAbs.setOption({ ...base(), legend: { show: false }, grid: { ...base().grid, right: 48 },
      xAxis: eixoVal((v) => fmt.dec(v, 1) + "%"), yAxis: eixoCat(absOrd.map((x) => x.a)),
      tooltip: { ...base().tooltip, trigger: "item", valueFormatter: (v) => fmt.pct(v) },
      series: [{ type: "bar", data: absOrd.map((x) => ({ value: +x.k.absenteismo.toFixed(2), itemStyle: { color: x.k.absenteismo > M.absenteismo ? cores.ruim : cores.ciano, borderRadius: [0, 6, 6, 0] } })),
        barWidth: "58%", label: { show: true, position: "right", color: cores.suave, formatter: (p) => fmt.pct(p.value) },
        markLine: { symbol: "none", silent: true, label: { show: false }, lineStyle: { type: "dashed", color: cores.atencao }, data: [{ xAxis: M.absenteismo }] } }] }, true);
  }

  // ---------- alertas automáticos ----------
  function desenharAlertas(mes, area) {
    const lista = [], i = idx(mes);
    D.areas.filter((a) => !area || a === area).forEach((a) => {
      const k = indicadores(mes, a), kAnt = i > 0 ? indicadores(D.meses[i - 1], a) : null;
      if (k.he_pct > M.he_pct * 1.3) lista.push([k.he_pct, `<b>${a}:</b> horas extras em ${fmt.pct(k.he_pct)} das horas (meta ${fmt.pct(M.he_pct)}), custo de ${fmt.reais(k.custo_he)} no mês.`]);
      if (k.rotatividade > M.rotatividade * 1.5 && k.desligamentos >= 2) lista.push([k.rotatividade, `<b>${a}:</b> rotatividade de ${fmt.pct(k.rotatividade)} (meta ${fmt.pct(M.rotatividade)}); ${k.voluntarios} das ${k.desligamentos} saídas foram pedidos de demissão.`]);
      if (k.absenteismo > M.absenteismo * 1.3) lista.push([k.absenteismo, `<b>${a}:</b> absenteísmo de ${fmt.pct(k.absenteismo)} (meta ${fmt.pct(M.absenteismo)}).`]);
      if (kAnt && k.tempo_contratar && k.tempo_contratar > M.tempo_contratar * 1.3) lista.push([k.tempo_contratar / 10, `<b>${a}:</b> ${fmt.int(k.tempo_contratar)} dias para contratar (meta ${M.tempo_contratar}) e ${k.vagas} vaga(s) aberta(s).`]);
    });
    const geral = indicadores(mes, area);
    if (!area && geral.custo_receita > M.custo_receita * 0.95) lista.push([geral.custo_receita / 10, `<b>Empresa:</b> custo de pessoal em ${fmt.pct(geral.custo_receita)} da receita, perto do limite de ${fmt.pct(M.custo_receita)}.`]);
    if (geral.saidas_90 > M.saidas_90) lista.push([geral.saidas_90 / 2, `<b>${area || "Empresa"}:</b> ${fmt.pct(geral.saidas_90)} dos contratados nos últimos 3 meses saíram antes de 90 dias (meta ${fmt.pct(M.saidas_90)}). Vale rever a seleção e a integração.`]);
    lista.sort((x, y) => y[0] - x[0]);
    const el = document.getElementById("alertas");
    el.innerHTML = lista.length ? lista.slice(0, 5).map(([, t]) => `<li><span class="ic">▲</span><span>${t}</span></li>`).join("")
      : `<li class="ok"><span class="ic">✓</span><span>Todos os indicadores dentro da meta neste mês.</span></li>`;
  }

  // ---------- tabela ----------
  let ordem = { col: "quadro", desc: true };
  const COLS = [
    ["area", "Área"], ["quadro", "Quadro"], ["rotatividade", "Rotatividade"], ["absenteismo", "Absenteísmo"],
    ["he_pct", "Horas extras"], ["custo_he", "Custo HE"], ["folha", "Folha"], ["encargos", "Encargos"], ["beneficios", "Benefícios"], ["custo_pessoal", "Custo total"], ["vagas", "Vagas abertas"]];
  function desenharTabela(mes, area) {
    let ls = D.areas.filter((a) => !area || a === area).map((a) => ({ area: a, ...indicadores(mes, a) }));
    ls.sort((x, y) => (ordem.col === "area" ? x.area.localeCompare(y.area) : x[ordem.col] - y[ordem.col]) * (ordem.desc ? -1 : 1));
    const tot = { area: "Total", ...indicadores(mes, area) };
    const cel = (l, c) => {
      const v = l[c];
      if (c === "area") return `<td>${v}</td>`;
      const ruim = (c === "rotatividade" && v > M.rotatividade) || (c === "absenteismo" && v > M.absenteismo) || (c === "he_pct" && v > M.he_pct);
      const txt = ["rotatividade", "absenteismo", "he_pct"].includes(c) ? fmt.pct(v) : (c.startsWith("custo") || ["folha", "encargos", "beneficios"].includes(c)) ? fmt.reais(v) : fmt.int(v);
      return `<td class="${ruim ? "ruim" : ""}">${txt}</td>`;
    };
    document.getElementById("tabela").innerHTML =
      `<thead><tr>${COLS.map(([c, n]) => `<th data-c="${c}">${n}${ordem.col === c ? (ordem.desc ? " ▼" : " ▲") : ""}</th>`).join("")}</tr></thead>
       <tbody>${ls.map((l) => `<tr>${COLS.map(([c]) => cel(l, c)).join("")}</tr>`).join("")}
       ${area ? "" : `<tr class="total">${COLS.map(([c]) => cel(tot, c)).join("")}</tr>`}</tbody>`;
    document.querySelectorAll("#tabela th").forEach((th) => th.onclick = () => {
      const c = th.dataset.c; ordem = { col: c, desc: ordem.col === c ? !ordem.desc : true }; desenharTabela(fMes.value, fArea.value);
    });
  }

  function atualizar() {
    const mes = fMes.value, area = fArea.value;
    document.getElementById("subtitulo").textContent = (area || "Todas as áreas") + " · " + fmt.mesLongo(mes);
    document.getElementById("atualizado").textContent = D.empresa + " · fechamento de " + fmt.mesLongo(mes);
    desenharCartoes(mes, area); desenharGraficos(mes, area); desenharAlertas(mes, area); desenharTabela(mes, area);
  }
  fMes.onchange = fArea.onchange = atualizar;
  atualizar();
  // Redesenha quando as fontes da marca terminam de carregar (evita legenda encavalada).
  if (document.fonts) document.fonts.ready.then(atualizar);
})();
