import type { PointerShowScript } from "@/site/pointer-show";

export const touch = true;

const show: PointerShowScript = async (p) => {
  const thumb = { sel: "input", dx: -50, dy: -2 };
  p.caption({ en: "A quick drag moves the value one to one", zh: "快速拖动，数值一比一地变化" });
  await p.place({ x: 0.3, y: 0.3 });
  await p.move(thumb);
  await p.rest(250);
  p.press();
  await p.move(p.spot(thumb, 110), { duration: 380, arc: 0 });
  await p.rest(350);
  p.release();
  await p.rest(900);
  p.caption({
    en: "A slow drag over the same distance moves it a third as far",
    zh: "同样的距离慢慢拖，数值只变化三分之一",
  });
  await p.move(thumb, { duration: 400 });
  await p.rest(250);
  p.press();
  await p.move(p.spot(thumb, -110), { pace: "pass", peak: 34, arc: 0 });
  await p.rest(400);
  p.release();
  await p.rest(1200);
};

export default show;
