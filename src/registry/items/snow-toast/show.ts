import type { PointerShowScript } from "@/site/pointer-show";

const toast = "[data-miyuki-snow-toaster] li";

const show: PointerShowScript = async (p) => {
  p.caption({ en: "Rest on a toast and it stays as long as you do", zh: "停在通知上，你停多久它就留多久" });
  await p.place({ x: 0.4, y: 0.3 });
  await p.click({ sel: "button", text: "Check the lifts" });
  await p.until(() => p.find(toast), 1500);
  await p.rest(900);
  await p.move(toast, { duration: 600 });
  await p.rest(2600);
  p.caption({ en: "Flick it toward the edge to throw it away", zh: "朝屏幕边缘一划，把它甩走" });
  await p.move({ sel: toast, x: 0, dx: -70, y: 0.5 }, { duration: 500 });
  await p.rest(350);
  await p.move({ sel: toast, x: 1, dx: 10, y: 0.55 }, { pace: "pass", peak: 2300, arc: 0 });
  await p.rest(1600);
};

export default show;
