import type { PointerShowScript } from "@/site/pointer-show";

const show: PointerShowScript = async (p) => {
  p.caption({ en: "Arrive gently and the ring is small and tight", zh: "轻轻到达，涟漪又小又紧" });
  await p.place({ x: 0.25, y: 0.6 });
  await p.rest(400);
  await p.move({ x: 0.4, y: 0.45 }, { pace: "pass", peak: 140, arc: 0.1 });
  await p.rest(1300);
  p.caption({ en: "Arrive fast and it spreads wide", zh: "快速到达，涟漪扩散得很开" });
  await p.move({ x: 0.72, y: 0.55 }, { peak: 1900 });
  await p.rest(1500);
  p.caption({ en: "A press sends a stronger double ring", zh: "按一下，激起更强的双圈涟漪" });
  await p.click({ x: 0.5, y: 0.42 }, { peak: 1500 });
  await p.rest(1600);
};

export default show;
