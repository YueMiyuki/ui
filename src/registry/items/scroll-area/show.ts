import type { PointerShowScript } from "@/site/pointer-show";

export const touch = true;

const show: PointerShowScript = async (p) => {
  const thumb = '[data-slot="scroll-area-thumb"]';
  const view = '[data-slot="scroll-area-viewport"]';
  p.caption({ en: "Drag the thumb quickly to travel the list", zh: "快速拖动滚动条，在列表里大步移动" });
  await p.place({ x: 0.2, y: 0.3 });
  await p.move({ sel: view, x: 0.6, y: 0.4 }, { duration: 600 });
  await p.rest(400);
  await p.move(thumb, { duration: 500 });
  await p.rest(300);
  p.press();
  await p.move(p.spot(thumb, 0, 90), { duration: 450, arc: 0 });
  await p.rest(350);
  p.release();
  await p.rest(900);
  p.caption({
    en: "Drag it slowly and the list creeps, to place a row exactly",
    zh: "慢慢拖动，列表缓缓移动，方便精确对准某一行",
  });
  await p.move(thumb, { duration: 300 });
  await p.rest(250);
  p.press();
  await p.move(p.spot(thumb, 0, 60), { pace: "pass", peak: 30, arc: 0 });
  await p.rest(400);
  p.release();
  await p.rest(1200);
};

export default show;
