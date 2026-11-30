import type { PointerShowScript } from "@/site/pointer-show";

const show: PointerShowScript = async (p) => {
  const bars = p.stage.querySelectorAll("[data-skim-target]");
  p.caption({ en: "Sweep along the bars: month and total keep pace", zh: "沿着柱形扫过：月份和总量始终跟得上" });
  await p.place({ sel: bars[0], x: -0.6, y: 0.6 });
  await p.rest(300);
  await p.move({ sel: bars[11], x: 0.7, y: 0.5 }, { pace: "pass", peak: 420, arc: 0 });
  p.caption({ en: "Stop on a month for the whole picture", zh: "停在某个月份上，查看完整数据" });
  await p.move({ sel: bars[6], x: 0.5, y: 0.5 }, { duration: 800 });
  await p.rest(1900);
  await p.move({ sel: bars[1], x: 0.5, y: 0.55 }, { duration: 800 });
  await p.rest(1600);
};

export default show;
