import type { PointerShowScript } from "@/site/pointer-show";

const show: PointerShowScript = async (p) => {
  const label = "label";
  p.caption({ en: "Drag a label sideways, slowly, to step one at a time", zh: "按住标签慢慢横向拖动，一次只变一步" });
  await p.place({ x: 0.1, y: 0.2 });
  await p.move(label);
  await p.rest(300);
  p.press();
  await p.move(p.spot(label, 64), { pace: "pass", peak: 50, arc: 0 });
  await p.rest(350);
  p.release();
  await p.rest(900);
  p.caption({ en: "Drag quickly and it runs in tens", zh: "快速拖动，数值十步十步地跳" });
  await p.move(label, { duration: 400 });
  await p.rest(250);
  p.press();
  await p.move(p.spot(label, 130), { pace: "pass", peak: 900, arc: 0 });
  await p.rest(300);
  await p.move(p.spot(label, -90), { pace: "pass", peak: 900, arc: 0 });
  await p.rest(300);
  p.release();
  await p.rest(1200);
};

export default show;
