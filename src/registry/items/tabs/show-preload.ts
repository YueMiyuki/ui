import type { PointerShowScript } from "@/site/pointer-show";

const tab = (name: string) => ({ sel: '[role="tab"]', text: name });

const show: PointerShowScript = async (p) => {
  p.caption({
    en: "The panel starts loading while the pointer is still on its way to the tab",
    zh: "指针还在前往标签的路上，面板就开始加载了",
  });
  await p.place({ x: 0.2, y: 0.85 });
  await p.rest(400);
  await p.click(tab("Lifts"), { duration: 620 });
  await p.rest(1700);
  await p.click(tab("Roads"), { duration: 520 });
  await p.rest(1700);
  p.caption({
    en: "With preloading off, each press has to wait for its panel",
    zh: "关闭预加载后，每次按下都得等面板加载",
  });
  await p.click({ sel: "label" }, { duration: 600 });
  await p.rest(500);
  await p.click(tab("Snow"), { duration: 620 });
  await p.rest(1500);
  await p.click(tab("Lifts"), { duration: 520 });
  await p.rest(1600);
};

export default show;
