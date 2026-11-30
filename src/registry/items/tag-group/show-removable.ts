import type { PointerShowScript } from "@/site/pointer-show";

const tap = async (p: Parameters<PointerShowScript>[0]) => {
  await p.rest(60);
  p.press();
  await p.rest(70);
  p.release();
};

const show: PointerShowScript = async (p) => {
  const remove = () => p.stage.querySelectorAll('[role="row"] button');
  p.caption({ en: "A careful press on the cross removes the tag", zh: "准确地按下叉号，移除这个标签" });
  await p.place({ x: 0.2, y: 0.2 });
  await p.click(remove()[1], { duration: 700 });
  await p.rest(1200);
  p.caption({
    en: "Overshoot it at speed into the gap, and the press still counts",
    zh: "快速冲过叉号落进空隙，这次按下依然有效",
  });
  await p.move({ x: 0.1, y: 0.8 }, { duration: 500 });
  await p.rest(300);
  const first = remove()[0];
  if (first) {
    await p.move({ sel: first, x: 1, dx: 8, y: 0.5 }, { peak: 1700, arc: 0.02 });
    await tap(p);
  }
  await p.rest(1700);
};

export default show;
