import type { PointerShowScript } from "@/site/pointer-show";

const show: PointerShowScript = async (p) => {
  const links = p.stage.querySelectorAll("a[data-pointer-landing]");
  p.caption({ en: "A pointer travelling across the text opens nothing", zh: "指针从文字上划过，不会打开任何预览" });
  await p.place({ sel: links[0], x: -1.6, y: 0.6 });
  await p.rest(250);
  await p.move({ sel: links[0], x: 2.4, y: 0.4 }, { pace: "pass", peak: 1100, arc: 0 });
  await p.rest(600);
  p.caption({ en: "Settle on a link and its preview opens", zh: "停在链接上，预览随即出现" });
  await p.move(links[0]);
  await p.rest(1500);
  p.caption({ en: "The next link answers at once", zh: "下一个链接立刻响应" });
  await p.move(links[1]);
  await p.rest(1300);
  await p.move(links[2]);
  await p.rest(1300);
};

export default show;
