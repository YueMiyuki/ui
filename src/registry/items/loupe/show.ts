import type { PointerShowScript } from "@/site/pointer-show";

const show: PointerShowScript = async (p) => {
  const picture = p.stage.querySelector("img")?.parentElement ?? p.stage;
  p.caption({ en: "While it travels the lens pulls back, to find the place", zh: "移动时镜头拉远，方便找到位置" });
  await p.place({ sel: picture, x: 0.12, y: 0.75 });
  await p.rest(400);
  await p.move({ sel: picture, x: 0.85, y: 0.3 }, { duration: 1100 });
  p.caption({ en: "As it slows the lens closes in, to read it", zh: "减速时镜头推近，方便看清细节" });
  await p.rest(1500);
  await p.move({ sel: picture, x: 0.3, y: 0.35 }, { duration: 1000 });
  await p.rest(1400);
  await p.move({ sel: picture, x: 0.36, y: 0.42 }, { pace: "pass", peak: 40, arc: 0 });
  await p.rest(900);
};

export default show;
