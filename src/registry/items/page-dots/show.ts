import type { PointerShowScript } from "@/site/pointer-show";

const show: PointerShowScript = async (p) => {
  const dot = (name: string) => `[role="group"] button[aria-label="${name}"]`;
  p.caption({ en: "Small dots are easy to overshoot when you hurry", zh: "匆忙时，小圆点很容易冲过头" });
  await p.place({ x: 0.5, y: 0.1 });
  await p.rest(300);
  await p.move({ sel: dot("Aomori"), y: 1, dy: 9 }, { peak: 1700, arc: 0.02 });
  await p.rest(60);
  p.press();
  await p.rest(70);
  p.release();
  p.caption({ en: "The press landed just past the dot and still counted", zh: "按下的位置刚好越过了圆点，仍然算数" });
  await p.rest(1500);
  await p.move({ x: 0.3, y: 0.15 }, { duration: 500 });
  await p.rest(250);
  await p.move({ sel: dot("Hakuba"), y: 1, dy: 9 }, { peak: 1700, arc: 0.02 });
  await p.rest(60);
  p.press();
  await p.rest(70);
  p.release();
  await p.rest(1500);
};

export default show;
