// Peças comuns a todos os painéis Argos Forge: formatação brasileira, cores e tema dos gráficos.
window.AF = (() => {
  const cores = { azul: "#1F6BFF", ciano: "#3CC8FF", lilas: "#7B8CFF", marinho: "#2A4A8A",
    bom: "#22C55E", ruim: "#FF5C7A", atencao: "#FF8A65", texto: "#FFFFFF", suave: "#9AA8C7", borda: "#1d2944" };
  const nf = (d) => new Intl.NumberFormat("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
  const fmt = {
    int: (v) => nf(0).format(v),
    dec: (v, d = 1) => nf(d).format(v),
    pct: (v, d = 1) => nf(d).format(v) + "%",
    reais: (v) => "R$ " + nf(0).format(v),
    reaisCurto: (v) => v < 0 ? "− " + fmt.reaisCurto(-v) : v >= 1e6 ? "R$ " + nf(2).format(v / 1e6) + " mi" : v >= 1e3 ? "R$ " + nf(0).format(v / 1e3) + " mil" : "R$ " + nf(0).format(v),
    mes: (ym) => { const [a, m] = ym.split("-"); return ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"][+m - 1] + "/" + a.slice(2); },
    mesLongo: (ym) => { const [a, m] = ym.split("-"); return ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"][+m - 1] + " de " + a; },
  };
  // Tema dos gráficos ECharts
  const base = () => ({
    textStyle: { fontFamily: "Instrument Sans", color: cores.suave },
    grid: { left: 8, right: 16, top: 28, bottom: 6, containLabel: true },
    tooltip: { trigger: "axis", backgroundColor: "#0b1222", borderColor: cores.borda, textStyle: { color: "#fff", fontFamily: "Instrument Sans" } },
    legend: { top: 0, right: 0, itemGap: 14, textStyle: { color: cores.suave, fontFamily: "Instrument Sans" }, itemWidth: 12, itemHeight: 8 },
    animationDuration: 500,
  });
  const eixoCat = (dados, extra = {}) => ({ type: "category", data: dados, axisLine: { lineStyle: { color: cores.borda } }, axisTick: { show: false }, axisLabel: { color: cores.suave }, ...extra });
  const eixoVal = (formatador, extra = {}) => ({ type: "value", splitLine: { lineStyle: { color: "#152036" } }, axisLabel: { color: cores.suave, formatter: formatador, hideOverlap: true }, ...extra });
  const graficos = [];
  const grafico = (id) => { const g = echarts.init(document.getElementById(id), null, { renderer: "canvas" }); graficos.push(g); return g; };
  window.addEventListener("resize", () => graficos.forEach((g) => g.resize()));
  // Símbolo da marca (logo B: escudo-forja)
  const simbolo = `<svg viewBox="0 0 184 200"><defs><linearGradient id="afg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3CC8FF"/><stop offset="1" stop-color="#1F6BFF"/></linearGradient></defs>
    <polygon points="92,6 176,52 176,148 92,194 8,148 8,52" fill="none" stroke="url(#afg)" stroke-width="12" stroke-linejoin="round"/>
    <path d="M40 160 L80 48 L104 48 L144 160 L120 160 L92 76 L64 160 Z" fill="#fff"/>
    <rect x="54" y="112" width="76" height="20" rx="10" fill="#070B14" stroke="#3CC8FF" stroke-width="4"/>
    <rect x="62" y="117" width="12" height="10" rx="2" fill="#3CC8FF"/><rect x="78" y="117" width="12" height="10" rx="2" fill="#1F6BFF"/>
    <rect x="94" y="117" width="12" height="10" rx="2" fill="#3CC8FF"/><rect x="110" y="117" width="12" height="10" rx="2" fill="#1F6BFF"/></svg>`;
  return { cores, fmt, base, eixoCat, eixoVal, grafico, simbolo };
})();
