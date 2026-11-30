import type { PointerShowScript } from "@/site/pointer-show";

const show: PointerShowScript = async (p) => {
  p.caption({ en: "Moving about normally does nothing", zh: "正常移动指针，什么都不会发生" });
  await p.place({ x: 0.2, y: 0.3 });
  await p.rest(250);
  await p.move({ x: 0.7, y: 0.45 }, { duration: 600 });
  await p.move({ x: 0.45, y: 0.6 }, { duration: 500 });
  await p.rest(500);
  p.caption({
    en: "Shake the pointer and everything you can press lights up",
    zh: "晃动指针，所有可以按的东西都会亮起来",
  });
  await p.shake({ strokes: 6, travel: 76, stroke: 105 });
  await p.rest(2000);
  await p.move({ x: 0.72, y: 0.3 }, { duration: 500 });
  await p.rest(400);
  await p.shake({ strokes: 6, travel: 76, stroke: 105 });
  await p.rest(1900);
};

export default show;
