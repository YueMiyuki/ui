import type { PointerShowScript } from "@/site/pointer-show";

const show: PointerShowScript = async (p) => {
  const handles = p.stage.querySelectorAll("[data-pointer-landing]");
  p.caption({ en: "Reading past a name opens nothing", zh: "从名字上读过去，什么都不会打开" });
  await p.place({ sel: handles[0], x: -1.2, y: 0.6 });
  await p.rest(300);
  await p.move({ sel: handles[0], x: 2.2, y: 0.4 }, { pace: "pass", peak: 1000, arc: 0 });
  await p.rest(600);
  p.caption({
    en: "Settle on it and the card opens; move onto the card and it stays",
    zh: "停在名字上，卡片打开；把指针移到卡片上，它保持打开",
  });
  await p.move(handles[0]);
  await p.until(() => p.find('[role="dialog"]'), 1500);
  await p.rest(900);
  await p.move({ sel: '[role="dialog"] button' }, { duration: 600 });
  await p.rest(1300);
  p.caption({ en: "Leave, and it closes once the pointer is clearly gone", zh: "离开后，等指针确实走远了它才关闭" });
  await p.move({ x: 0.82, y: 0.2 }, { duration: 700 });
  await p.rest(1300);
};

export default show;
