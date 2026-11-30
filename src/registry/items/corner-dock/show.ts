import type { PointerShowScript } from "@/site/pointer-show";

export const touch = true;

const show: PointerShowScript = async (p) => {
  const panel = "[data-corner]";
  p.caption({
    en: "Throw the panel and it flies to the corner it was heading for",
    zh: "把面板甩出去，它会飞向它要去的那个角",
  });
  await p.place({ x: 0.5, y: 0.6 });
  await p.move(panel, { duration: 600 });
  await p.rest(300);
  p.press();
  await p.move(p.spot(panel, -230, -150), { pace: "pass", peak: 1100, arc: 0 });
  p.release();
  await p.rest(1700);
  p.caption({ en: "Let go at rest and it takes the nearest corner", zh: "静止后松手，它停靠到最近的角" });
  await p.move(panel, { duration: 600 });
  await p.rest(250);
  p.press();
  await p.move({ x: 0.3, y: 0.72 }, { duration: 1000 });
  await p.rest(500);
  p.release();
  await p.rest(1500);
  p.caption({ en: "The outlines show where it would land right now", zh: "虚线框显示此刻松手会落在哪里" });
  await p.move(panel, { duration: 600 });
  await p.rest(250);
  p.press();
  await p.move({ x: 0.5, y: 0.5 }, { duration: 700 });
  await p.move({ x: 0.66, y: 0.3 }, { pace: "pass", peak: 1000, arc: 0 });
  p.release();
  await p.rest(1700);
};

export default show;
