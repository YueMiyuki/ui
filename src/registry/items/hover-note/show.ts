import type { PointerShowScript } from "@/site/pointer-show";

const show: PointerShowScript = async (p) => {
  const words = p.stage.querySelectorAll("[data-pointer-landing]");
  p.caption({ en: "Reading past a word does not open its note", zh: "读过一个词，并不会弹出它的注释" });
  await p.place({ sel: words[0], x: -0.9, y: 0.6 });
  await p.rest(250);
  await p.move({ sel: words[1], x: 1.6, y: 0.4 }, { pace: "pass", peak: 1000, arc: 0 });
  await p.rest(600);
  p.caption({
    en: "Settle on it and the note appears, then follows the pointer",
    zh: "停在词上，注释出现，并跟着指针移动",
  });
  await p.move({ sel: words[0], x: 0.3 });
  await p.rest(900);
  await p.move({ sel: words[0], x: 0.8 }, { duration: 700 });
  await p.rest(900);
  await p.move(words[2]);
  await p.rest(1400);
};

export default show;
