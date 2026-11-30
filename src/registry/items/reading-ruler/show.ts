import type { PointerShowScript } from "@/site/pointer-show";

const show: PointerShowScript = async (p) => {
  const paragraphs = p.stage.querySelectorAll("p");
  const first = paragraphs[1] ?? paragraphs[0];
  const last = paragraphs[paragraphs.length - 1];
  p.caption({ en: "Read slowly and a band settles on your line", zh: "慢慢阅读，一条色带会落在你正读的那一行" });
  await p.place({ sel: first, x: 0.04, y: 0.16 });
  await p.rest(500);
  await p.move({ sel: first, x: 0.62, y: 0.18 }, { pace: "pass", peak: 110, arc: 0 });
  await p.move({ sel: first, x: 0.3, y: 0.5 }, { duration: 900 });
  await p.rest(700);
  p.caption({ en: "Hurry and it gets out of the way", zh: "快速移动时，它会自动让开" });
  await p.move({ sel: last, x: 0.8, y: 0.2 }, { peak: 1500 });
  await p.rest(450);
  p.caption({ en: "Slow down again and it comes back", zh: "再次放慢，它又回来了" });
  await p.move({ sel: last, x: 0.5, y: 0.5 }, { pace: "pass", peak: 90, arc: 0 });
  await p.rest(1200);
};

export default show;
