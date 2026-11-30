import type { PointerShowScript } from "@/site/pointer-show";

const show: PointerShowScript = async (p) => {
  p.caption({ en: "A pointer passing through shows nothing", zh: "指针只是路过，什么都不显示" });
  await p.place({ x: 0.06, y: 0.47 });
  await p.rest(250);
  await p.move({ x: 0.94, y: 0.53 }, { pace: "pass", peak: 1500 });
  await p.rest(700);
  p.caption({ en: "Slow down onto a button and its tip opens at once", zh: "减速停在按钮上，提示立刻出现" });
  await p.move({ sel: "button", text: "Top" });
  await p.rest(1100);
  p.caption({ en: "Now its neighbours open the moment you head for them", zh: "这时移向旁边的按钮，提示随即跟上" });
  await p.move({ sel: "button", text: "Right" });
  await p.rest(750);
  await p.move({ sel: "button", text: "Bottom" });
  await p.rest(750);
  await p.move({ sel: "button", text: "Left" });
  await p.rest(900);
};

export default show;
