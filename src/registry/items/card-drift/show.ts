import type { PointerShowScript } from "@/site/pointer-show";

const show: PointerShowScript = async (p) => {
  const row = "[data-pointer-landing]";
  p.caption({ en: "A pointer passing over the row does not stop it", zh: "指针从这一行上经过，它不会停下" });
  await p.place({ sel: row, x: 0.15, y: -0.25 });
  await p.rest(400);
  await p.move({ sel: row, x: 0.75, y: 1.3 }, { pace: "pass", peak: 1300, arc: 0 });
  await p.rest(1300);
  p.caption({ en: "Settle on a card and the row eases to a stop", zh: "停在一张卡片上，整行缓缓停下" });
  await p.move({ sel: row, x: 0.5, y: 0.5 }, { duration: 700 });
  await p.rest(2600);
  p.caption({ en: "Leave and it picks up again", zh: "离开后，它又慢慢动起来" });
  await p.move({ sel: row, x: 0.6, y: 1.45 }, { duration: 600 });
  await p.rest(1800);
};

export default show;
