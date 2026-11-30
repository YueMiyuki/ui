import type { PointerShowScript } from "@/site/pointer-show";

const show: PointerShowScript = async (p) => {
  const tiles = p.stage.querySelectorAll("[data-skim-target]");
  p.caption({
    en: "Skim and a small tag keeps up: a name and one figure",
    zh: "快速浏览时，一个小标签跟着指针：一个名字，一个数字",
  });
  await p.place({ sel: tiles[0], x: -0.15, y: 0.55 });
  await p.rest(300);
  await p.move({ sel: tiles[3], x: 0.8, y: 0.45 }, { pace: "pass", peak: 520, arc: 0 });
  await p.move({ sel: tiles[7], x: 0.6, y: 0.5 }, { duration: 420 });
  await p.move({ sel: tiles[5], x: 0.4, y: 0.55 }, { pace: "pass", peak: 520, arc: 0 });
  p.caption({ en: "Settle on one and it opens into the full card", zh: "停在其中一个上，它展开成完整的卡片" });
  await p.move({ sel: tiles[6], x: 0.5, y: 0.5 }, { duration: 700 });
  await p.rest(1800);
  p.caption({ en: "Speed up and it folds back to the tag", zh: "再加速，它又收回成标签" });
  await p.move({ sel: tiles[1], x: 0.5, y: 0.5 }, { pace: "pass", peak: 620 });
  await p.move({ sel: tiles[2], x: 0.5, y: 0.5 }, { duration: 650 });
  await p.rest(1500);
};

export default show;
