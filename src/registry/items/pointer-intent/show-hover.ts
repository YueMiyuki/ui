import type { PointerShowScript } from "@/site/pointer-show";

const show: PointerShowScript = async (p) => {
  p.caption({ en: "Plain hover waits for the pointer to arrive", zh: "普通悬停要等指针到了才开始" });
  await p.place({ x: 0.04, y: 0.12 });
  await p.rest(300);
  await p.move({ sel: "button:not([data-intent-target])", text: "Kiso" }, { duration: 520 });
  await p.rest(700);
  await p.move({ sel: "button:not([data-intent-target])", text: "Lake" }, { duration: 420 });
  await p.rest(600);
  p.caption({
    en: "With pointer intent the card answers before it gets there",
    zh: "有了指针意图，卡片在指针到达之前就有了反应",
  });
  await p.move({ x: 0.04, y: 0.62 }, { duration: 600 });
  await p.rest(300);
  await p.move({ sel: "[data-intent-target]", text: "Kiso" }, { duration: 520 });
  await p.rest(700);
  await p.move({ sel: "[data-intent-target]", text: "Lake" }, { duration: 420 });
  await p.rest(700);
  await p.move({ sel: "[data-intent-target]", text: "Otaru" }, { duration: 620 });
  await p.rest(800);
};

export default show;
