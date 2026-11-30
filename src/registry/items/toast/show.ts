import type { PointerShowScript } from "@/site/pointer-show";

const toast = '[role="alert"], [role="status"]';

const show: PointerShowScript = async (p) => {
  p.caption({ en: "Rest the pointer on a toast and its timer holds", zh: "把指针停在通知上，它的计时就会暂停" });
  await p.place({ x: 0.3, y: 0.3 });
  await p.click({ sel: "button", text: "Sync station" });
  await p.until(() => p.find(toast), 1500);
  await p.rest(500);
  await p.move(toast, { duration: 600 });
  await p.rest(2600);
  p.caption({ en: "Flick across it toward the edge and it is thrown away", zh: "朝屏幕边缘快速一划，它就被甩走了" });
  await p.move({ sel: toast, x: 0, dx: -70, y: 0.5 }, { duration: 500 });
  await p.rest(350);
  await p.move({ sel: toast, x: 1, dx: 12, y: 0.55 }, { pace: "pass", peak: 2300, arc: 0 });
  await p.rest(1400);
  p.caption({ en: "A slow pass over a new one changes nothing", zh: "慢慢经过一条新通知，什么都不会改变" });
  await p.click({ sel: "button", text: "Save changes" }, { duration: 600 });
  await p.until(() => p.find(toast), 1500);
  await p.rest(700);
  await p.move({ sel: toast, x: 0.5, y: 0, dy: -40 }, { duration: 500 });
  await p.move({ sel: toast, x: 0.4, y: 1, dy: 6 }, { pace: "pass", peak: 420, arc: 0 });
  await p.rest(1500);
};

export default show;
