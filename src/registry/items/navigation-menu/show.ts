import type { PointerShowScript } from "@/site/pointer-show";

const top = (name: string) => ({ sel: "[data-navigation-menu-top]", text: name });

const show: PointerShowScript = async (p) => {
  p.caption({ en: "A pointer crossing the bar opens nothing", zh: "指针从导航栏上划过，什么都不会打开" });
  await p.place({ x: 0.08, y: 0.2 });
  await p.rest(300);
  await p.move({ x: 0.75, y: 0.05 }, { pace: "pass", peak: 1400, arc: 0 });
  await p.rest(700);
  p.caption({ en: "Land on Stays and its panel opens", zh: "停在 Stays 上，它的面板随即打开" });
  await p.move(top("Stays"), { duration: 650 });
  await p.rest(1300);
  p.caption({ en: "Its neighbour answers at once", zh: "旁边的菜单立刻响应" });
  await p.move(top("Journeys"), { duration: 450 });
  await p.rest(1100);
  p.caption({ en: "Move down into the panel and it stays", zh: "把指针移进面板，它保持打开" });
  await p.move({ ...top("Journeys"), x: 0.3, y: 3.2 }, { duration: 560, arc: 0 });
  await p.rest(1300);
  p.caption({ en: "Move on and it closes", zh: "指针离开后，它才关闭" });
  await p.move({ x: 0.8, y: 0.9 }, { duration: 700 });
  await p.rest(1100);
};

export default show;
