import type { PointerShowScript } from "@/site/pointer-show";

const show: PointerShowScript = async (p) => {
  p.ghost(false);
  p.caption({ en: "The dot stretches the way it travels", zh: "圆点会顺着移动的方向拉长" });
  await p.place({ x: 0.12, y: 0.75 });
  await p.rest(400);
  await p.move({ x: 0.9, y: 0.6 }, { peak: 1700 });
  await p.move({ x: 0.2, y: 0.7 }, { peak: 1700 });
  await p.rest(500);
  p.caption({ en: "It lands on a control and wraps it", zh: "停在一个控件上，就把它圈住" });
  await p.move({ sel: "button", text: "Check in" }, { duration: 650 });
  await p.rest(1400);
  await p.move({ sel: "a", text: "Tickets" }, { duration: 650 });
  await p.rest(1300);
  await p.move('button[aria-label="Save trip"]', { duration: 650 });
  await p.rest(1300);
  p.caption({ en: "Speed away and it gathers back into the dot", zh: "加速离开，它又收回成一个圆点" });
  await p.move({ x: 0.85, y: 0.82 }, { peak: 1800 });
  await p.rest(900);
};

export default show;
