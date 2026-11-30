import type { PointerShowScript } from "@/site/pointer-show";

const show: PointerShowScript = async (p) => {
  p.caption({ en: "Slow, and the ribbon swells like a loaded brush", zh: "慢下来，丝带像蘸满墨的笔一样变宽" });
  await p.place({ x: 0.24, y: 0.62 });
  await p.rest(400);
  await p.move({ x: 0.5, y: 0.4 }, { pace: "pass", peak: 130, arc: 0.22 });
  await p.rest(700);
  p.caption({ en: "Hurry, and it narrows to a line", zh: "加快速度，它收窄成一条线" });
  await p.move({ x: 0.78, y: 0.62 }, { peak: 1500, arc: 0.2 });
  await p.move({ x: 0.3, y: 0.34 }, { peak: 1700, arc: 0.2 });
  await p.rest(500);
  await p.move({ x: 0.55, y: 0.58 }, { pace: "pass", peak: 120, arc: 0.2 });
  await p.rest(1200);
};

export default show;
