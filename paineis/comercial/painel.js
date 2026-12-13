// Painel Comercial (conjunto D: completo). Fórmulas conforme a skill paineis-de-gestao (indicadores.md).
(() => {
  const D = window.DADOS_COM, { fmt, cores, base, eixoCat, eixoVal, grafico } = AF, M = D.metas;
  document.getElementById("simbolo").innerHTML = AF.simbolo;
  const REF = new Date(D.data_referencia + "T12:00:00");
  const dataBR = (iso) => iso.slice(8, 10) + "/" + iso.slice(5, 7);
  const estreito = () => window.innerWidth < 700;   // celular: menos rótulos nos gráficos
  const plural = (n, s, p) => fmt.int(n) + " " + (n === 1 ? s : p);

  const fMes = document.getElementById("f-mes");
  D.meses.slice(-12).reverse().forEach((m) => fMes.add(new Option(fmt.mesLongo(m), m)));

  const linha = (mes) => D.linhas.find((l) => l.mes === mes);
  const idx = (mes) => D.meses.indexOf(mes);
  function ind(mes) {
    const l = linha(mes), f = l.funil, pipe = l.pipeline.reduce((s, p) => s + p.valor, 0);
    const cl = Object.values(l.clientes).sort((a, b) => b - a);
    return { fat: l.faturamento, ating: l.faturamento / l.meta * 100, vendas: l.vendas, ticket: l.ticket,
      conv: f.fechadas / f.oportunidades * 100, pipe, cobertura: pipe / l.meta,
      conc: cl.slice(0, 5).reduce((a, b) => a + b, 0) / l.faturamento * 100, l };
  }

  // ---------- cartões ----------
  const CARTOES = [
    { id: "fat", rotulo: "Faturamento", f: fmt.reaisCurto, tipo: "rs", fora: (k) => k.ating < M.atingimento, metaTxt: (k) => "meta " + fmt.reaisCurto(k.l.meta) },
    { id: "ating", rotulo: "Atingimento da meta", f: (v) => fmt.pct(v), tipo: "pct", fora: (k) => k.ating < M.atingimento, metaTxt: () => "meta 100%" },
    { id: "vendas", rotulo: "Vendas fechadas", f: (v) => fmt.int(v), un: "vendas", tipo: "int" },
    { id: "ticket", rotulo: "Ticket médio", f: fmt.reaisCurto, tipo: "rs", metaTxt: () => "faturamento ÷ vendas" },
    { id: "conv", rotulo: "Taxa de conversão", f: (v) => fmt.pct(v), tipo: "pct", fora: (k) => k.conv < M.conversao, metaTxt: () => "meta " + fmt.pct(M.conversao) },
    { id: "pipe", rotulo: "Pipeline em aberto", f: fmt.reaisCurto, tipo: "rs", fora: (k) => k.cobertura < M.cobertura_pipeline,
      metaTxt: (k) => fmt.dec(k.cobertura, 2) + "× a meta · mín. " + fmt.dec(M.cobertura_pipeline) + "×" },
    { id: "conc", rotulo: "5 maiores clientes", f: (v) => fmt.pct(v), tipo: "pct", menorMelhor: true, fora: (k) => k.conc > M.concentracao_top5,
      metaTxt: () => "limite " + fmt.pct(M.concentracao_top5, 0) + " do faturamento" },
  ];
  function seta(a, b, menorMelhor, tipo) {
    if (b == null) return "";
    const dif = a - b, lim = tipo === "pct" ? 0.05 : tipo === "rs" ? Math.abs(b) * 0.005 : 0.5;
    if (Math.abs(dif) < lim) return `<span class="igual">= igual ao mês anterior</span>`;
    const sobe = dif > 0, cls = sobe === !!menorMelhor ? (sobe ? "sobe-ruim" : "desce-ruim") : (sobe ? "sobe-bom" : "desce-bom");
    const txt = tipo === "pct" ? fmt.dec(Math.abs(dif)) + " p.p." : tipo === "rs" ? fmt.pct(Math.abs(dif) / Math.abs(b) * 100) : fmt.int(Math.abs(dif));
    return `<span class="${cls}">${sobe ? "▲" : "▼"} ${txt} vs mês anterior</span>`;
  }
  function cartoes(mes) {
    const i = idx(mes), k = ind(mes), kA = ind(D.meses[i - 1]);
    const serie = (id) => D.meses.slice(Math.max(0, i - 11), i + 1).map((m) => ind(m)[id]);
    const el = document.getElementById("kpis"); el.innerHTML = "";
    CARTOES.forEach((c) => {
      const v = k[c.id], fora = c.fora ? c.fora(k) : false, valor = c.f(v);
      const div = document.createElement("div"); div.className = "kpi" + (fora ? " alerta" : "");
      div.innerHTML = `<div class="rotulo">${c.rotulo}</div>
        <div class="valor">${c.tipo === "pct" ? valor.replace("%", '<span class="pc">%</span>') : valor}${c.un ? `<small>${c.un}</small>` : ""}</div>
        <div class="comp">${seta(v, kA[c.id], c.menorMelhor, c.tipo)}</div><div class="comp"><span class="meta">${c.metaTxt ? c.metaTxt(k) : ""}</span></div><div class="mini"></div>`;
      el.appendChild(div);
      echarts.init(div.querySelector(".mini")).setOption({ grid: { left: 0, right: 0, top: 2, bottom: 2 }, xAxis: { type: "category", show: false }, yAxis: { type: "value", show: false, scale: true },
        series: [{ type: "line", data: serie(c.id), smooth: true, symbol: "none", lineStyle: { width: 2, color: fora ? cores.ruim : cores.ciano },
          areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: (fora ? cores.ruim : cores.ciano) + "55" }, { offset: 1, color: "transparent" }]) } }] });
    });
  }

  // ---------- gráficos ----------
  const gMeta = grafico("g-meta"), gProj = grafico("g-proj"), gFunil = grafico("g-funil"), gRank = grafico("g-rank"), gPipe = grafico("g-pipe"), gAbc = grafico("g-abc");

  function metaMensal(mes) {
    const i = idx(mes), jan = D.meses.slice(Math.max(0, i - 11), i + 1), ls = jan.map(linha);
    gMeta.setOption({ ...base(), xAxis: eixoCat(jan.map(fmt.mes)), yAxis: eixoVal((v) => fmt.reaisCurto(v)),
      tooltip: { ...base().tooltip, formatter: (ps) => { const l = ls[ps[0].dataIndex]; return ps[0].axisValue + "<br>Faturamento: " + fmt.reais(l.faturamento) + "<br>Meta: " + fmt.reais(l.meta) + "<br>Atingimento: " + fmt.pct(l.faturamento / l.meta * 100); } },
      series: [
        { name: "Faturamento", type: "bar", barWidth: "55%", data: ls.map((l) => ({ value: Math.round(l.faturamento), itemStyle: { color: l.faturamento >= l.meta ? cores.azul : cores.ruim, borderRadius: [4, 4, 0, 0] } })),
          label: { show: !estreito(), position: "top", fontSize: 10.5, color: cores.suave, formatter: (p) => fmt.pct(ls[p.dataIndex].faturamento / ls[p.dataIndex].meta * 100) } },
        { name: "Meta", type: "line", data: ls.map((l) => Math.round(l.meta)), symbol: "circle", symbolSize: 5, lineStyle: { color: "#fff", width: 2, type: "dashed" }, itemStyle: { color: "#fff" }, z: 5 }] }, true);
  }

  function projecao() {
    const A = D.mes_atual, dias = A.dias_uteis, real = A.diario, n = real.length, N = dias.length;
    const feito = real.reduce((s, d) => s + d.valor, 0), proj = feito / n * N, falta = Math.max(0, A.meta - feito);
    let ac = 0; const acum = real.map((d) => (ac += d.valor));
    const serieReal = dias.map((_, i) => (i < n ? Math.round(acum[i]) : null));
    const serieProj = dias.map((_, i) => (i < n - 1 ? null : Math.round(feito + feito / n * (i - n + 1))));
    const serieMeta = dias.map((_, i) => Math.round(A.meta / N * (i + 1)));
    const pctProj = proj / A.meta * 100;
    document.getElementById("ajuda-proj").textContent = "Faturamento acumulado até " + dataBR(real[n - 1].dia) + " · " + n + " de " + N + " dias úteis · projeção = ritmo atual até o fim do mês";
    document.getElementById("destaques").innerHTML =
      `<div>Realizado<b>${fmt.reaisCurto(feito)}</b></div><div>Meta do mês<b>${fmt.reaisCurto(A.meta)}</b></div>` +
      `<div class="${pctProj < 100 ? "ruim" : "bom"}">Projeção<b>${fmt.reaisCurto(proj)} · ${fmt.pct(pctProj).replace("%", '<span class="pc">%</span>')}</b></div>` +
      `<div>Precisa vender por dia útil<b>${fmt.reaisCurto(falta / (N - n))}</b></div>`;
    gProj.setOption({ ...base(), grid: { ...base().grid, top: 30 }, xAxis: eixoCat(dias.map(dataBR), { axisLabel: { color: cores.suave, interval: 3 } }), yAxis: eixoVal((v) => fmt.reaisCurto(v)),
      tooltip: { ...base().tooltip, valueFormatter: (v) => (v == null ? "-" : fmt.reais(v)) },
      series: [
        { name: "Realizado", type: "line", data: serieReal, smooth: true, symbolSize: 5, lineStyle: { color: cores.ciano, width: 3 }, itemStyle: { color: cores.ciano },
          areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: cores.ciano + "44" }, { offset: 1, color: "transparent" }]) } },
        { name: "Projeção", type: "line", data: serieProj, symbol: "none", lineStyle: { color: pctProj < 100 ? cores.ruim : cores.bom, width: 2.5, type: "dashed" }, itemStyle: { color: pctProj < 100 ? cores.ruim : cores.bom } },
        { name: "Ritmo da meta", type: "line", data: serieMeta, symbol: "none", lineStyle: { color: cores.suave, width: 1.5, type: "dotted" }, itemStyle: { color: cores.suave } }] }, true);
    return { feito, proj, pctProj, falta, restam: N - n };
  }

  function funil(mes) {
    const l = linha(mes), f = l.funil;
    const etapas = [["Contatos", f.contatos], ["Oportunidades", f.oportunidades], ["Propostas", f.propostas], ["Vendas fechadas", f.fechadas]];
    document.getElementById("ajuda-funil").textContent = "No mês · conversão (vendas ÷ oportunidades) " + fmt.pct(f.fechadas / f.oportunidades * 100) + " · ciclo médio de " + fmt.int(l.ciclo_dias) + " dias";
    gFunil.setOption({ ...base(), legend: { show: false }, tooltip: { trigger: "item", backgroundColor: "#0b1222", borderColor: cores.borda, textStyle: { color: "#fff" },
        formatter: (p) => p.name + ": " + fmt.int(p.value) + (p.dataIndex ? " (" + fmt.pct(p.value / etapas[p.dataIndex - 1][1] * 100) + " da etapa anterior)" : "") },
      series: [{ type: "funnel", sort: "none", left: "4%", right: "4%", top: 8, bottom: 8, minSize: estreito() ? "45%" : "28%", gap: 4,
        label: { show: true, position: "inside", color: "#fff", fontSize: 13, lineHeight: 18,
          formatter: (p) => "{n|" + p.name + "}\n" + fmt.int(p.value) + (p.dataIndex ? "  ·  " + fmt.pct(p.value / etapas[p.dataIndex - 1][1] * 100, 0) : ""),
          rich: { n: { fontFamily: "Tektur", fontSize: 13, color: "#fff" } } },
        itemStyle: { borderWidth: 0 },
        data: etapas.map(([n, v], i) => ({ name: n, value: v, itemStyle: { color: [cores.marinho, cores.azul, cores.lilas, cores.ciano][i] } })) }] }, true);
  }

  function ranking(mes) {
    const vs = linha(mes).vendedores.map((v) => ({ ...v, pct: v.faturamento / v.meta * 100 })).sort((a, b) => a.pct - b.pct);
    gRank.setOption({ ...base(), legend: { show: false }, grid: { ...base().grid, right: 70, top: 10 },
      xAxis: eixoVal((v) => fmt.int(v) + "%", { max: (x) => Math.max(140, Math.ceil(x.max / 10) * 10) }), yAxis: eixoCat(vs.map((v) => v.nome)),
      tooltip: { ...base().tooltip, formatter: (ps) => { const v = vs[ps[0].dataIndex]; return v.nome + "<br>Faturamento: " + fmt.reais(v.faturamento) + "<br>Meta: " + fmt.reais(v.meta) + "<br>Atingimento: " + fmt.pct(v.pct); } },
      series: [{ type: "bar", barWidth: "60%", data: vs.map((v) => ({ value: +v.pct.toFixed(1), itemStyle: { color: v.pct >= 100 ? cores.ciano : v.pct >= 80 ? cores.azul : cores.ruim, borderRadius: [0, 4, 4, 0] } })),
        label: { show: true, position: "right", fontSize: 11, color: cores.suave, formatter: (p) => fmt.pct(p.value, 0) + " · " + fmt.reaisCurto(vs[p.dataIndex].faturamento).replace("R$ ", "") },
        markLine: { symbol: "none", silent: true, label: { show: false }, lineStyle: { type: "dashed", color: "#fff" }, data: [{ xAxis: 100 }] } }] }, true);
  }

  function pipeline(mes) {
    const k = ind(mes), ps = k.l.pipeline, pond = ps.reduce((s, p) => s + p.valor * p.probabilidade, 0);
    document.getElementById("ajuda-pipe").textContent = "Fim de " + fmt.mesLongo(mes) + " · total " + fmt.reaisCurto(k.pipe) + " · previsão ponderada " + fmt.reaisCurto(pond) + " (valor × chance de fechar)";
    const ord = ps.slice().reverse();
    gPipe.setOption({ ...base(), legend: { show: false }, grid: { ...base().grid, right: 120, top: 10 }, xAxis: eixoVal((v) => fmt.reaisCurto(v), { axisLabel: { show: false } }), yAxis: eixoCat(ord.map((p) => p.etapa)),
      tooltip: { ...base().tooltip, formatter: (x) => { const p = ord[x[0].dataIndex]; return p.etapa + "<br>" + plural(p.qtd, "negócio", "negócios") + " · " + fmt.reais(p.valor) + "<br>Chance de fechar: " + fmt.pct(p.probabilidade * 100, 0); } },
      series: [{ type: "bar", barWidth: "55%", data: ord.map((p, i) => ({ value: Math.round(p.valor), itemStyle: { color: [cores.ciano, cores.lilas, cores.azul, cores.marinho][i], borderRadius: [0, 4, 4, 0] } })),
        label: { show: true, position: "right", fontSize: 11, color: cores.suave, formatter: (x) => { const p = ord[x.dataIndex]; return fmt.reaisCurto(p.valor) + " · " + plural(p.qtd, "negócio", "negócios"); } } }] }, true);
  }

  function abc(mes) {
    const i = idx(mes), jan = D.meses.slice(Math.max(0, i - 11), i + 1), tot = {};
    jan.forEach((m) => Object.entries(linha(m).clientes).forEach(([c, v]) => (tot[c] = (tot[c] || 0) + v)));
    const lista = Object.entries(tot).sort((a, b) => b[1] - a[1]), soma = lista.reduce((s, x) => s + x[1], 0);
    let ac = 0; const pts = lista.map(([c, v]) => { const antes = ac; ac += v; return { c, v, acum: ac / soma * 100, classe: antes / soma < 0.8 ? "A" : antes / soma < 0.95 ? "B" : "C" }; });
    const n = { A: 0, B: 0, C: 0 }; pts.forEach((p) => n[p.classe]++);
    document.getElementById("ajuda-abc").textContent = "Faturamento dos últimos 12 meses (" + fmt.mes(jan[0]) + " a " + fmt.mes(jan[jan.length - 1]) + ") · " +
      "A: " + plural(n.A, "cliente", "clientes") + " = 80% do faturamento · B: " + n.B + " · C: " + n.C + " · linha = % acumulado · tracejados = 80% e 95%";
    const COR = { A: cores.azul, B: cores.lilas, C: cores.marinho };
    gAbc.setOption({ ...base(), legend: { show: false }, grid: { ...base().grid, top: 16, bottom: 4, right: 40 },
      xAxis: eixoCat(pts.map((p) => p.c), { axisLabel: { color: cores.suave, interval: 0, rotate: 60, fontSize: 10 } }),
      yAxis: [eixoVal((v) => fmt.reaisCurto(v)), eixoVal((v) => fmt.int(v) + "%", { splitLine: { show: false }, min: 0, max: 100 })],
      tooltip: { ...base().tooltip, formatter: (ps) => { const p = pts[ps[0].dataIndex]; return p.c + " · classe " + p.classe + "<br>Faturamento: " + fmt.reais(p.v) + " (" + fmt.pct(p.v / soma * 100) + ")<br>Acumulado: " + fmt.pct(p.acum); } },
      series: [
        { type: "bar", barWidth: "70%", data: pts.map((p) => ({ value: Math.round(p.v), itemStyle: { color: COR[p.classe], borderRadius: [3, 3, 0, 0] } })) },
        { type: "line", yAxisIndex: 1, data: pts.map((p) => +p.acum.toFixed(1)), smooth: true, symbol: "none", lineStyle: { color: "#fff", width: 2 },
          markLine: { symbol: "none", silent: true, lineStyle: { type: "dashed", color: cores.atencao }, label: { show: false }, data: [{ yAxis: 80 }, { yAxis: 95 }] } }] }, true);
    return { top: pts[0], soma };
  }

  // ---------- alertas ----------
  function alertas(mes, pj, topo) {
    const k = ind(mes), l = k.l, lista = [];
    if (mes === D.meses[D.meses.length - 1] && pj.pctProj < 100)
      lista.push(`<b>Dezembro</b>: no ritmo atual, fecha em ${fmt.reaisCurto(pj.proj)} (${fmt.pct(pj.pctProj)} da meta). Faltam ${fmt.reaisCurto(pj.falta)} em ${plural(pj.restam, "dia útil", "dias úteis")}.`);
    if (k.ating < M.atingimento) lista.push(`<b>Faturamento</b> em ${fmt.pct(k.ating)} da meta (faltaram ${fmt.reaisCurto(l.meta - l.faturamento)}).`);
    if (k.conv < M.conversao) lista.push(`<b>Conversão</b> em ${fmt.pct(k.conv)} (meta ${fmt.pct(M.conversao)}) e ciclo de ${fmt.int(l.ciclo_dias)} dias. Vale revisar as propostas paradas.`);
    const baixos = l.vendedores.filter((v) => v.faturamento / v.meta < 0.8);
    if (baixos.length) lista.push(`<b>${baixos.map((v) => v.nome).join(" e ")}</b> abaixo de 80% da meta individual. Vale acompanhar de perto.`);
    if (k.conc > M.concentracao_top5) {
      const c = Object.entries(l.clientes).sort((a, b) => b[1] - a[1])[0];
      lista.push(`<b>Concentração</b>: os 5 maiores clientes somam ${fmt.pct(k.conc)} do faturamento (limite ${fmt.pct(M.concentracao_top5, 0)}). Só o ${c[0]} responde por ${fmt.pct(c[1] / l.faturamento * 100)}.`);
    }
    if (k.cobertura < M.cobertura_pipeline) lista.push(`<b>Pipeline</b> cobre só ${fmt.dec(k.cobertura, 2)}× a meta (mínimo ${fmt.dec(M.cobertura_pipeline)}×). Faltam oportunidades novas.`);
    document.getElementById("alertas").innerHTML = lista.length ? lista.slice(0, 5).map((t) => `<li><span class="ic">▲</span><span>${t}</span></li>`).join("")
      : `<li class="ok"><span class="ic">✓</span><span>Todos os indicadores dentro da meta neste mês.</span></li>`;
  }

  function atualizar() {
    const mes = fMes.value;
    document.getElementById("subtitulo").textContent = "Fechamento de " + fmt.mesLongo(mes) + " · dezembro em andamento até " + REF.toLocaleDateString("pt-BR");
    document.getElementById("atualizado").textContent = D.empresa + " · mesma empresa dos painéis de RH e Financeiro";
    cartoes(mes); metaMensal(mes); funil(mes); ranking(mes); pipeline(mes);
    const pj = projecao(), topo = abc(mes);
    alertas(mes, pj, topo);
  }
  fMes.onchange = atualizar;
  atualizar();
  // Redesenha quando as fontes da marca terminam de carregar (evita legenda encavalada).
  if (document.fonts) document.fonts.ready.then(atualizar);
})();
