import type { PointerShowScript } from "@/site/pointer-show";

const show: PointerShowScript = async (p) => {
  const buttons = p.stage.querySelectorAll("button");
  const large = buttons[2];
  const filled = buttons[5] ?? large;
  p.caption({ en: "Brush past and the cross turns the way you came", zh: "从它旁边掠过，叉号顺着你来的方向转动" });
  await p.place({ sel: large, x: -4, y: 0.2 });
  await p.rest(300);
  await p.move({ sel: large, x: 5, y: 0.3 }, { pace: "pass", peak: 420, arc: 0 });
  await p.rest(700);
  await p.move({ sel: large, x: -4, y: 0.7 }, { pace: "pass", peak: 420, arc: 0 });
  await p.rest(700);
  p.caption({ en: "Faster, and it turns further", zh: "速度更快，转得也更多" });
  await p.move({ sel: filled, x: 6, y: 0.3 }, { pace: "pass", peak: 1700, arc: 0 });
  await p.rest(700);
  await p.move({ sel: filled, x: -5, y: 0.7 }, { pace: "pass", peak: 1700, arc: 0 });
  await p.rest(700);
  p.caption({ en: "Land on it and it is ready to press", zh: "停在它上面，就可以按下了" });
  await p.move(large, { duration: 500 });
  await p.rest(900);
};

export default show;
