// Painel Financeiro (conjunto C: visão completa). Fórmulas conforme a skill paineis-de-gestao (indicadores.md).
(() => {
  const D = window.DADOS_FIN, { fmt, cores, base, eixoCat, eixoVal, grafico } = AF, M = D.metas;
  document.getElementById("simbolo").innerHTML = AF.simbolo;
  const REF = new Date(D.data_referencia + "T12:00:00");
  const dataBR = (iso) => iso.slice(8, 10) + "/" + iso.slice(5, 7);
  const dataLonga = (d) => d.toLocaleDateString("pt-BR");

  const fMes = document.getElementById("f-mes");
  D.meses.slice(-12).reverse().forEach((m) => fMes.add(new Option(fmt.mesLongo(m), m)));

  const linha = (mes) => D.linhas.find((l) => l.mes === mes);
  const idx = (mes) => D.meses.indexOf(mes);
  const DESPESAS = D.categorias.filter((c) => !c.startsWith("Dedu"));
  function ind(mes) {
    const l = linha(mes), rb = l.receita_bruta;
    const despReal = DESPESAS.reduce((s, c) => s + l.real[c], 0), despOrc = DESPESAS.reduce((s, c) => s + l.orcado[c], 0);
    return { receita: rb, lucro: l.lucro_liquido, margem: l.lucro_liquido / rb * 100, saldo: l.saldo_caixa,
      inad: l.inadimplencia_pct, execucao: despReal / despOrc * 100, pmr: l.prazo_medio_recebimento, l };
  }

  // ---------- cartões ----------
  const CARTOES = [
    { id: "receita", rotulo: "Receita bruta", f: fmt.reaisCurto, menorMelhor: false, tipo: "rs" },
    { id: "lucro", rotulo: "Lucro líquido", f: fmt.reaisCurto, menorMelhor: false, tipo: "rs" },
    { id: "margem", rotulo: "Margem líquida", baseTxt: "da receita bruta", f: (v) => fmt.pct(v), meta: M.margem_liquida, menorMelhor: false, tipo: "pct" },
    { id: "saldo", rotulo: "Saldo de caixa", f: fmt.reaisCurto, meta: M.saldo_minimo, menorMelhor: false, tipo: "rs", metaTxt: "mínimo " + fmt.reaisCurto(M.saldo_minimo) },
    { id: "inad", rotulo: "Inadimplência", baseTxt: "do total a receber", f: (v) => fmt.pct(v), meta: M.inadimplencia, menorMelhor: true, tipo: "pct" },
    { id: "execucao", rotulo: "Despesas × orçamento", f: (v) => fmt.pct(v), meta: 100, menorMelhor: true, tipo: "pct", metaTxt: "limite 100% do orçado" },
    { id: "pmr", rotulo: "Prazo médio de recebimento", f: (v) => fmt.int(v), un: "dias", meta: M.prazo_medio_recebimento, menorMelhor: true, tipo: "int" },
  ];
  function seta(a, b, menorMelhor, tipo) {
    if (b == null) return "";
    const dif = a - b, lim = tipo === "pct" ? 0.05 : tipo === "rs" ? Math.abs(b) * 0.005 : 0.5;
    if (Math.abs(dif) < lim) return `<span class="igual">= igual ao mês anterior</span>`;
    const sobe = dif > 0, cls = sobe === menorMelhor ? (sobe ? "sobe-ruim" : "desce-ruim") : (sobe ? "sobe-bom" : "desce-bom");
    const txt = tipo === "pct" ? fmt.dec(Math.abs(dif)) + " p.p." : tipo === "rs" ? fmt.pct(Math.abs(dif) / Math.abs(b) * 100) : fmt.int(Math.abs(dif));
    return `<span class="${cls}">${sobe ? "▲" : "▼"} ${txt} vs mês anterior</span>`;
  }
  function cartoes(mes) {
    const i = idx(mes), k = ind(mes), kA = ind(D.meses[i - 1]);
    const serie = (id) => D.meses.slice(Math.max(0, i - 11), i + 1).map((m) => ind(m)[id]);
    const el = document.getElementById("kpis"); el.innerHTML = "";
    CARTOES.forEach((c) => {
      const v = k[c.id], fora = c.meta != null && (c.menorMelhor ? v > c.meta : v < c.meta);
      const metaTxt = c.metaTxt || (c.meta != null ? "meta " + (c.tipo === "pct" ? fmt.pct(c.meta) : fmt.int(c.meta) + " " + (c.un || "")) : "");
      const valor = c.f(v);
      const div = document.createElement("div"); div.className = "kpi" + (fora ? " alerta" : "");
      div.innerHTML = `<div class="rotulo">${c.rotulo}</div>
        <div class="valor">${c.tipo === "pct" ? valor.replace("%", '<span class="pc">%</span>') : valor}${c.un ? `<small>${c.un}</small>` : ""}</div>
        <div class="comp">${seta(v, kA[c.id], c.menorMelhor, c.tipo)}</div><div class="comp">${c.baseTxt ? `<span class="meta">${c.baseTxt}</span>` : ""}<span class="meta">${c.baseTxt ? "· " : ""}${metaTxt}</span></div><div class="mini"></div>`;
      el.appendChild(div);
      echarts.init(div.querySelector(".mini")).setOption({ grid: { left: 0, right: 0, top: 2, bottom: 2 }, xAxis: { type: "category", show: false }, yAxis: { type: "value", show: false, scale: true },
        series: [{ type: "line", data: serie(c.id), smooth: true, symbol: "none", lineStyle: { width: 2, color: fora ? cores.ruim : cores.ciano },
          areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: (fora ? cores.ruim : cores.ciano) + "55" }, { offset: 1, color: "transparent" }]) } }] });
    });
  }

  // ---------- gráficos mensais ----------
  const gRes = grafico("g-res"), gFluxo = grafico("g-fluxo"), gDre = grafico("g-dre"), gInad = grafico("g-inad"), gOrc = grafico("g-orc");
  function resultado(mes) {
    const i = idx(mes), jan = D.meses.slice(Math.max(0, i - 11), i + 1), ks = jan.map(ind);
    gRes.setOption({ ...base(), xAxis: eixoCat(jan.map(fmt.mes)),
      yAxis: [eixoVal((v) => fmt.reaisCurto(v)), eixoVal((v) => fmt.dec(v, 0) + "%", { splitLine: { show: false }, min: 0, max: 25 })],
      tooltip: { ...base().tooltip, formatter: (ps) => ps[0].axisValue + "<br>" + ps.map((p) => `${p.marker}${p.seriesName}: ${p.seriesIndex === 2 ? fmt.pct(p.value) : fmt.reais(p.value)}`).join("<br>") },
      series: [
        { name: "Receita bruta", type: "bar", data: ks.map((k) => Math.round(k.receita)), itemStyle: { color: cores.azul, borderRadius: [4, 4, 0, 0] } },
        { name: "Lucro líquido", type: "bar", data: ks.map((k) => Math.round(k.lucro)), itemStyle: { color: cores.ciano, borderRadius: [4, 4, 0, 0] } },
        { name: "Margem líquida", type: "line", yAxisIndex: 1, data: ks.map((k) => +k.margem.toFixed(2)), smooth: true, symbolSize: 6, lineStyle: { color: "#fff", width: 2 }, itemStyle: { color: "#fff" },
          markLine: { symbol: "none", silent: true, label: { formatter: "meta " + fmt.pct(M.margem_liquida), color: cores.suave, position: "insideEndTop" }, lineStyle: { type: "dashed", color: cores.atencao }, data: [{ yAxis: M.margem_liquida }] } }] }, true);
  }
  function dre(mes) {
    const l = linha(mes), rb = l.receita_bruta, r = l.real;
    const passos = [["Receita bruta", rb, "total"], ["Impostos s/ vendas", -r["Deduções (impostos sobre vendas)"]], ["Receita líquida", null, "sub"],
      ["Terceiros", -r["Custos dos serviços (terceiros)"]], ["Pessoal", -r["Pessoal"]], ["Administrativas", -r["Despesas administrativas"]],
      ["Comerciais", -r["Despesas comerciais e marketing"]], ["Ocupação", -r["Ocupação (aluguel e energia)"]], ["Tecnologia", -r["Tecnologia e softwares"]],
      ["Depreciação", -r["Depreciação"]], ["Financeiras", -r["Despesas financeiras"]], ["IR e CSLL", -l.ir_csll], ["Lucro líquido", null, "total"]];
    let acum = 0; const invis = [], vis = [], cor = [], valores = [];
    passos.forEach(([n, v, t]) => {
      if (t === "total" || t === "sub") { const val = v != null ? v : acum; if (v != null) acum = v; invis.push(0); vis.push(Math.round(val)); cor.push(t === "sub" ? cores.marinho : cores.azul); valores.push(val); }
      else { const novo = acum + v; invis.push(Math.round(novo)); vis.push(Math.round(-v)); cor.push(cores.lilas); valores.push(v); acum = novo; }
    });
    cor[cor.length - 1] = l.lucro_liquido / rb * 100 < M.margem_liquida ? cores.ruim : cores.ciano;
    // celular: cascata deitada, uma linha por item, para nome e valor caberem
    const el = document.getElementById("g-dre"), deitada = el.clientWidth < 420;
    el.style.height = deitada ? "400px" : "300px"; gDre.resize();
    const eixoItens = deitada ? eixoCat(passos.map((p) => p[0]), { inverse: true, axisLabel: { color: cores.suave, interval: 0, fontSize: 11 } }) : eixoCat(passos.map((p) => p[0]), { axisLabel: { color: cores.suave, interval: 0, rotate: 35, fontSize: 11 } });
    const eixoReais = eixoVal((v) => fmt.reaisCurto(v), deitada ? { axisLabel: { show: false } } : {});
    gDre.setOption({ ...base(), legend: { show: false }, grid: { ...base().grid, bottom: 10, ...(deitada ? { top: 4, right: 52 } : {}) },
      xAxis: deitada ? eixoReais : eixoItens, yAxis: deitada ? eixoItens : eixoReais,
      tooltip: { ...base().tooltip, formatter: (ps) => { const i = ps[0].dataIndex; return passos[i][0] + "<br>" + (valores[i] < 0 ? "− " : "") + fmt.reais(Math.abs(valores[i])) + " (" + fmt.pct(Math.abs(valores[i]) / rb * 100) + " da receita)"; } },
      series: [{ type: "bar", stack: "c", data: invis, itemStyle: { color: "transparent" }, emphasis: { disabled: true } },
        { type: "bar", stack: "c", data: vis.map((v, i) => ({ value: v, itemStyle: { color: cor[i], borderRadius: 3 } })),
          label: { show: true, position: deitada ? "right" : "top", color: cores.suave, fontSize: 10.5, formatter: (p) => fmt.reaisCurto(Math.abs(valores[p.dataIndex])).replace("R$ ", "") } }] }, true);
  }
  function orcamento(mes) {
    const l = linha(mes), cats = DESPESAS.slice().sort((a, b) => l.real[a] - l.real[b]);
    const NOMES = { "Custos dos serviços (terceiros)": "Terceiros", "Pessoal": "Pessoal", "Despesas administrativas": "Administrativas", "Despesas comerciais e marketing": "Comerciais e marketing",
      "Ocupação (aluguel e energia)": "Aluguel e energia", "Tecnologia e softwares": "Tecnologia", "Depreciação": "Depreciação", "Despesas financeiras": "Financeiras" };
    const curto = (c) => NOMES[c] || c;
    gOrc.setOption({ ...base(), grid: { ...base().grid, right: 90 }, xAxis: eixoVal((v) => fmt.reaisCurto(v)), yAxis: eixoCat(cats.map(curto)),
      tooltip: { ...base().tooltip, valueFormatter: (v) => fmt.reais(v) },
      series: [
        { name: "Orçado", type: "bar", data: cats.map((c) => Math.round(l.orcado[c])), itemStyle: { color: cores.marinho, borderRadius: [0, 4, 4, 0] }, barGap: "10%" },
        { name: "Realizado", type: "bar", data: cats.map((c) => ({ value: Math.round(l.real[c]), itemStyle: { color: l.real[c] > l.orcado[c] * 1.02 ? cores.ruim : cores.ciano, borderRadius: [0, 4, 4, 0] } })),
          label: { show: true, position: "right", fontSize: 11, formatter: (p) => { const c = cats[p.dataIndex], d = (l.real[c] / l.orcado[c] - 1) * 100; return (d > 0 ? "+" : "") + fmt.pct(d); },
            color: cores.suave } }] }, true);
  }

  // ---------- posição de caixa (fixa na data de referência) ----------
  function caixa() {
    const ult = D.linhas[D.linhas.length - 1];
    const semanas = Array.from({ length: 13 }, (_, i) => { const d = new Date(REF); d.setDate(d.getDate() + 7 * i); return { ini: d, ent: 0, sai: 0, itens: [] }; });
    D.titulos.filter((t) => t.tipo !== "vencido").forEach((t) => {
      const i = Math.floor((new Date(t.vencimento + "T12:00:00") - REF) / (7 * 864e5)); if (i < 0 || i > 12) return;
      if (t.tipo === "receber") semanas[i].ent += t.valor; else semanas[i].sai += t.valor; semanas[i].itens.push(t);
    });
    let s = ult.saldo_caixa; const saldos = semanas.map((w) => (s += w.ent - w.sai));
    document.getElementById("ajuda-fluxo").textContent = "Próximas 13 semanas a partir de " + dataLonga(REF) + " · linha = saldo previsto · tracejado = saldo mínimo";
    gFluxo.setOption({ ...base(), xAxis: eixoCat(semanas.map((w) => w.ini.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }))), yAxis: eixoVal((v) => fmt.reaisCurto(v)),
      tooltip: { ...base().tooltip, valueFormatter: (v) => fmt.reais(Math.abs(v)) },
      series: [
        { name: "Entradas", type: "bar", stack: "f", data: semanas.map((w) => Math.round(w.ent)), itemStyle: { color: cores.ciano, borderRadius: [3, 3, 0, 0] } },
        { name: "Saídas", type: "bar", stack: "f", data: semanas.map((w) => -Math.round(w.sai)), itemStyle: { color: cores.lilas, borderRadius: [0, 0, 3, 3] } },
        { name: "Saldo previsto", type: "line", data: saldos.map(Math.round), smooth: true, symbolSize: 6, lineStyle: { color: "#fff", width: 2.5 },
          itemStyle: { color: (p) => p.value < M.saldo_minimo ? cores.ruim : "#fff" },
          markLine: { symbol: "none", silent: true, label: { show: false }, lineStyle: { type: "dashed", color: cores.atencao }, data: [{ yAxis: M.saldo_minimo }] } }] }, true);
    // contas da semana
    const sem = semanas[0], fimSem = new Date(REF); fimSem.setDate(fimSem.getDate() + 6);   // semana de 7 dias, a mesma do gráfico de fluxo
    document.getElementById("ajuda-semana").textContent = "De " + dataLonga(REF) + " a " + dataLonga(fimSem) + " · maiores valores";
    const bloco = (tipo, titulo, cls) => {
      const its = sem.itens.filter((t) => t.tipo === tipo).sort((a, b) => b.valor - a.valor), tot = its.reduce((x, t) => x + t.valor, 0);
      return `<div><h3>${titulo}<b>${fmt.reaisCurto(tot)}</b></h3><ul>${its.slice(0, 6).map((t) =>
        `<li class="${cls}${t.valor > 300000 ? " destaque" : ""}"><span class="d">${dataBR(t.vencimento)}</span><span>${t.descricao}<br><span class="d">${t.quem}</span></span><span class="v">${fmt.reaisCurto(t.valor)}</span></li>`).join("")}
        ${its.length > 6 ? `<li class="${cls}"><span></span><span class="d">+ ${its.length - 6} ${its.length - 6 === 1 ? "conta menor" : "contas menores"}</span><span></span></li>` : ""}</ul></div>`;
    };
    document.getElementById("contas").innerHTML = bloco("receber", "A receber", "entra") + bloco("pagar", "A pagar", "sai");
    // inadimplência por faixa
    const faixas = ["1 a 30 dias", "31 a 60 dias", "61 a 90 dias", "mais de 90 dias"];
    const venc = D.titulos.filter((t) => t.tipo === "vencido"), porFaixa = faixas.map((f) => venc.filter((t) => t.descricao.endsWith(f)).reduce((x, t) => x + t.valor, 0));
    const total = porFaixa.reduce((a, b) => a + b, 0);
    document.getElementById("ajuda-inad").textContent = "Títulos vencidos em " + dataLonga(REF) + " · total de " + fmt.reais(total) + " em " + venc.length + " títulos · % = parte do total vencido";
    gInad.setOption({ ...base(), legend: { show: false }, xAxis: eixoCat(faixas, { axisLabel: { color: cores.suave, interval: 0, ...(gInad.getWidth() < 420 ? { width: 54, overflow: "break" } : {}) } }), yAxis: eixoVal((v) => fmt.reaisCurto(v)),
      tooltip: { ...base().tooltip, valueFormatter: (v) => fmt.reais(v) },
      series: [{ type: "bar", barWidth: "50%", data: porFaixa.map((v, i) => ({ value: Math.round(v), itemStyle: { color: [cores.ciano, cores.azul, cores.atencao, cores.ruim][i], borderRadius: [5, 5, 0, 0] } })),
        label: { show: true, position: "top", color: cores.suave, formatter: (p) => fmt.reaisCurto(p.value) + " · " + fmt.pct(p.value / total * 100, 0) } }] }, true);
    return { saldos, semanas };
  }

  // ---------- alertas ----------
  function alertas(mes, cx) {
    const k = ind(mes), l = k.l, lista = [];
    if (k.margem < M.margem_liquida) lista.push(`<b>Margem líquida</b> de ${fmt.pct(k.margem)} da receita bruta, abaixo da meta de ${fmt.pct(M.margem_liquida)}. O custo com pessoal está em ${fmt.pct(l.real["Pessoal"] / k.receita * 100)} da receita.`);
    if (k.inad > M.inadimplencia) lista.push(`<b>Inadimplência</b> em ${fmt.pct(k.inad)} do total a receber (meta ${fmt.pct(M.inadimplencia)}). Vale cobrar os títulos com mais de 60 dias.`);
    DESPESAS.forEach((c) => { const d = (l.real[c] / l.orcado[c] - 1) * 100; if (d > 15) lista.push(`<b>${c}</b> ${fmt.pct(d, 0)} acima do orçado (${fmt.reais(l.real[c] - l.orcado[c])} a mais).`); });
    if (mes === D.meses[D.meses.length - 1]) {
      const minI = cx.saldos.indexOf(Math.min(...cx.saldos));
      if (cx.saldos[minI] < M.saldo_minimo) lista.push(`<b>Caixa</b> previsto em ${fmt.reaisCurto(cx.saldos[minI])} na semana de ${cx.semanas[minI].ini.toLocaleDateString("pt-BR")}, abaixo do mínimo de ${fmt.reaisCurto(M.saldo_minimo)} (13º salário, impostos e retirada de lucros).`);
    }
    document.getElementById("alertas").innerHTML = lista.length ? lista.slice(0, 5).map((t) => `<li><span class="ic">▲</span><span>${t}</span></li>`).join("")
      : `<li class="ok"><span class="ic">✓</span><span>Todos os indicadores dentro da meta neste mês.</span></li>`;
  }

  const cx = caixa();
  function atualizar() {
    const mes = fMes.value;
    document.getElementById("subtitulo").textContent = "Fechamento de " + fmt.mesLongo(mes) + " · caixa em " + dataLonga(REF);
    document.getElementById("atualizado").textContent = D.empresa + " · mesma empresa do painel de RH";
    cartoes(mes); resultado(mes); dre(mes); orcamento(mes); alertas(mes, cx);
  }
  fMes.onchange = atualizar;
  atualizar();
  // Redesenha quando as fontes da marca terminam de carregar (evita legenda encavalada).
  if (document.fonts) document.fonts.ready.then(atualizar);
})();
