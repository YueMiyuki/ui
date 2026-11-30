import type { PointerShowScript } from "@/site/pointer-show";

export const touch = true;

const show: PointerShowScript = async (p) => {
  const bars = p.stage.querySelector('[role="group"] [role="group"]') ?? p.stage.querySelectorAll('[role="group"]')[1];
  if (!bars) return;
  p.caption({
    en: "Press on the bars to jump there, then drag fast to scrub",
    zh: "按在波形上跳到那里，再快速拖动来回寻找",
  });
  await p.place({ sel: bars, x: 0.1, y: -0.8 });
  await p.move({ sel: bars, x: 0.25, y: 0.5 });
  await p.rest(200);
  p.press();
  await p.move(p.spot({ sel: bars, x: 0.25, y: 0.5 }, 120), { duration: 420, arc: 0 });
  await p.rest(350);
  p.release();
  await p.rest(900);
  p.caption({
    en: "Drag slowly and it scrubs at a third of the rate, for the exact moment",
    zh: "慢慢拖动，速度降到三分之一，方便找到准确的时刻",
  });
  await p.move({ sel: bars, x: 0.55, y: 0.5 }, { duration: 350 });
  p.press();
  await p.move(p.spot({ sel: bars, x: 0.55, y: 0.5 }, 110), { pace: "pass", peak: 36, arc: 0 });
  await p.rest(400);
  p.release();
  await p.rest(1200);
};

export default show;
