import type { PointerShowScript } from "@/site/pointer-show";

const show: PointerShowScript = async (p) => {
  p.caption({ en: "Slow, and the flakes fall thick and close", zh: "慢下来，雪花落得又密又近" });
  await p.place({ x: 0.24, y: 0.62 });
  await p.rest(400);
  await p.move({ x: 0.5, y: 0.4 }, { pace: "pass", peak: 130, arc: 0.22 });
  await p.rest(700);
  p.caption({ en: "Hurry, and they thin out along the path", zh: "加快速度，雪花沿着轨迹变得稀疏" });
  await p.move({ x: 0.78, y: 0.62 }, { peak: 1500, arc: 0.2 });
  await p.move({ x: 0.3, y: 0.34 }, { peak: 1700, arc: 0.2 });
  await p.rest(500);
  await p.move({ x: 0.55, y: 0.58 }, { pace: "pass", peak: 120, arc: 0.2 });
  await p.rest(1200);
};

export default show;
