import type { PointerShowScript } from "@/site/pointer-show";

const tap = async (p: Parameters<PointerShowScript>[0]) => {
  await p.rest(60);
  p.press();
  await p.rest(70);
  p.release();
};

const show: PointerShowScript = async (p) => {
  const crystals = p.stage.querySelectorAll('[role="radiogroup"] label');
  p.caption({
    en: "Come down fast and the press lands just under a crystal",
    zh: "快速向下移动，按下的位置刚好落在水晶下方",
  });
  await p.place({ sel: crystals[1], x: 0.5, y: -4 });
  await p.rest(400);
  await p.move({ sel: crystals[1], x: 0.5, y: 1, dy: 9 }, { peak: 1700, arc: 0.02 });
  await tap(p);
  p.caption({ en: "The crystal the pointer had just crossed takes it", zh: "指针刚刚越过的那颗水晶接下了这次按压" });
  await p.rest(1600);
  await p.move({ sel: crystals[4], x: 1.6, y: -3 }, { duration: 500 });
  await p.rest(300);
  await p.move({ sel: crystals[4], x: 0.5, y: 1, dy: 9 }, { peak: 1700, arc: 0.02 });
  await tap(p);
  await p.rest(1700);
};

export default show;
