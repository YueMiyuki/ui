import type { PointerShowScript } from "@/site/pointer-show";

const menu = '[role="menu"]';
const item = (text: string) => ({ sel: '[role="menuitem"]', text });

const show: PointerShowScript = async (p) => {
  p.caption({ en: "A pointer passing over the bar opens nothing", zh: "指针从导航上掠过，什么都不会打开" });
  await p.place({ x: 0.06, y: 0.15 });
  await p.rest(250);
  await p.move({ x: 0.94, y: 0.17 }, { pace: "pass", peak: 1500 });
  await p.rest(600);
  p.caption({ en: "Land on Trips and its menu opens", zh: "停在 Trips 上，菜单随即打开" });
  await p.move({ sel: "[data-hover-menu-trigger]", text: "Trips" });
  await p.until(() => p.find(menu), 1200);
  await p.rest(500);
  await p.move(item("Lake"), { duration: 420 });
  await p.rest(400);
  p.caption({ en: "Overshoot its edge at speed and it holds", zh: "快速冲出菜单边缘，它仍然保持打开" });
  await p.move({ sel: menu, x: 1, dx: 52, y: 0.5 }, { peak: 1500 });
  await p.rest(140);
  await p.move({ sel: menu, x: 0.7, y: 0.5 }, { duration: 260 });
  await p.rest(700);
  p.caption({ en: "Keep going and it lets go", zh: "继续远离，它才会关闭" });
  await p.move({ x: 0.95, y: 0.86 }, { peak: 1100 });
  await p.rest(700);
  p.caption({ en: "A submenu waits while the pointer heads for it", zh: "指针朝子菜单移动时，子菜单会等着它" });
  await p.move({ sel: "[data-hover-menu-trigger]", text: "Huts" });
  await p.until(() => p.find(menu), 1200);
  await p.rest(400);
  await p.move(item("Four ranges"), { duration: 420 });
  await p.until(() => p.find(item("Central Alps")), 1500);
  await p.rest(350);
  await p.move(item("Central Alps"), { duration: 520, arc: 0 });
  await p.rest(1000);
};

export default show;
