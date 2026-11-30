import type { PointerShowScript } from "@/site/pointer-show";

const menu = '[role="menu"]';

const show: PointerShowScript = async (p) => {
  const triggers = p.stage.querySelectorAll("[data-hover-menu-trigger]");
  const tried = async (trigger: Element) => {
    await p.move(trigger);
    await p.until(() => p.find(menu), 1200);
    await p.rest(450);
    await p.move({ sel: '[role="menuitem"]', text: "Settings" }, { duration: 400 });
    await p.rest(300);
    await p.move({ sel: menu, x: 1, dx: 44, y: 0.62 }, { peak: 1500 });
    await p.rest(160);
    await p.move({ sel: menu, x: 0.75, y: 0.62 }, { duration: 260 });
    await p.rest(250);
    return p.find(menu) !== null;
  };
  await p.place({ x: 0.06, y: 0.12 });
  p.caption({ en: "Plain: overshoot the edge and the menu is gone", zh: "普通菜单：冲出边缘，菜单就没了" });
  await p.rest(300);
  const plain = await tried(triggers[0]);
  p.note(
    plain ? { en: "Still open", zh: "仍然打开" } : { en: "Closed", zh: "已关闭" },
    undefined,
    plain ? "good" : "bad",
  );
  await p.rest(1200);
  p.note(null);
  p.caption({ en: "Forgiving: the same overshoot, and it is still there", zh: "宽容菜单：同样冲出边缘，它还在" });
  const kind = await tried(triggers[1]);
  p.note(
    kind ? { en: "Still open", zh: "仍然打开" } : { en: "Closed", zh: "已关闭" },
    undefined,
    kind ? "good" : "bad",
  );
  await p.rest(1300);
  p.note(null);
  p.caption({ en: "Keep going and it lets go", zh: "继续远离，它才会关闭" });
  await p.move({ x: 0.96, y: 0.9 }, { peak: 1100 });
  await p.rest(700);
};

export default show;
