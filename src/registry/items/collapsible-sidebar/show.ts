import type { PointerShowScript } from "@/site/pointer-show";

const show: PointerShowScript = async (p) => {
  const strip = "[data-pointer-landing]";
  p.caption({ en: "A pointer crossing the strip does not open it", zh: "指针只是穿过侧边栏，它不会展开" });
  await p.place({ x: 0.55, y: 0.3 });
  await p.rest(300);
  await p.move({ x: 0.012, y: 0.42 }, { pace: "pass", peak: 1500, arc: 0 });
  await p.move({ x: 0.5, y: 0.62 }, { pace: "pass", peak: 1500, arc: 0 });
  await p.rest(800);
  p.caption({ en: "Land in it and it opens", zh: "停在侧边栏里，它才会展开" });
  await p.move({ sel: 'a[aria-label="Forecasts"], a', text: "Forecasts" }, { duration: 650 });
  await p.rest(1300);
  p.caption({ en: "Overshoot its edge and come back: it is still open", zh: "冲出边缘再回来：它仍然开着" });
  await p.move({ sel: strip, x: 1, dx: 46, y: 0.4 }, { peak: 1500 });
  await p.rest(120);
  await p.move({ sel: strip, x: 0.6, y: 0.4 }, { duration: 280 });
  await p.rest(900);
  p.caption({ en: "Move on and it closes", zh: "指针离开后，它才收起" });
  await p.move({ x: 0.7, y: 0.5 }, { duration: 600 });
  await p.rest(1100);
};

export default show;
