import type { PointerShowScript } from "@/site/pointer-show";

const card = (port: string) => `[data-port="${port}"]`;

const show: PointerShowScript = async (p) => {
  p.caption({
    en: "The timetable starts loading while the pointer is still on its way",
    zh: "指针还在路上，时刻表就开始加载了",
  });
  await p.place({ x: 0.08, y: 0.9 });
  await p.rest(300);
  await p.move(card("Hakodate"), { duration: 620 });
  await p.rest(900);
  p.caption({ en: "Change course and the guess follows", zh: "中途改变方向，预测也随之改变" });
  await p.move(card("Rishiri"), { duration: 560 });
  await p.rest(700);
  await p.move(card("Yakushima"), { duration: 560 });
  await p.rest(900);
  p.caption({ en: "Sweep past without slowing and nothing is chosen", zh: "不减速地一扫而过，就不会选中任何一项" });
  await p.move({ x: 0.03, y: 0.6 }, { duration: 500 });
  await p.rest(250);
  await p.move({ x: 0.97, y: 0.38 }, { pace: "pass", peak: 1700 });
  await p.rest(700);
};

export default show;
