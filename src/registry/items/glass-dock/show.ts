import type { PointerShowScript } from "@/site/pointer-show";

const show: PointerShowScript = async (p) => {
  const icon = (name: string) => `a[aria-label="${name}"]`;
  p.caption({ en: "A fast pass along the dock leaves it flat", zh: "指针快速掠过程序坞，图标保持不动" });
  await p.place({ sel: icon("Home"), x: -3, y: 0.4 });
  await p.rest(300);
  await p.move({ sel: icon("Settings"), x: 4, y: 0.6 }, { pace: "pass", peak: 1500, arc: 0 });
  await p.rest(800);
  p.caption({
    en: "Slow down to choose and the icons swell under the pointer",
    zh: "放慢速度挑选时，指针下的图标才会放大",
  });
  await p.move({ sel: icon("Settings"), x: 0.5, y: 0.5 }, { duration: 600 });
  await p.move({ sel: icon("Map"), x: 0.5, y: 0.5 }, { pace: "pass", peak: 150, arc: 0 });
  await p.rest(500);
  await p.move(icon("Peaks"), { duration: 800 });
  await p.rest(1400);
};

export default show;
