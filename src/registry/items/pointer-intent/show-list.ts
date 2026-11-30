import type { PointerShowScript } from "@/site/pointer-show";

const row = (text: string) => ({ sel: "[data-intent-target]", text });

const show: PointerShowScript = async (p) => {
  p.caption({ en: "The highlight runs ahead of a moving pointer", zh: "指针移动时，高亮跑在它前面" });
  await p.place({ sel: "[data-intent-target]", x: 0.5, y: -0.9 });
  await p.rest(300);
  await p.move(row("Kiso"), { pace: "pass", peak: 420, arc: 0 });
  await p.rest(500);
  p.caption({ en: "Slow down and it waits where the pointer is", zh: "减速后，它就停在指针所在的那一行" });
  await p.move(row("Nozawa"), { duration: 900 });
  await p.rest(900);
  p.caption({ en: "A quick dash commits to where it is heading", zh: "快速一划，直接落到它要去的那一行" });
  await p.move(row("Niseko"), { duration: 300 });
  await p.rest(900);
};

export default show;
