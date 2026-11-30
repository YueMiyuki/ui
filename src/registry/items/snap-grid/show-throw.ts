import type { PointerShowScript } from "@/site/pointer-show";

export const touch = true;

const show: PointerShowScript = async (p) => {
  const parcel = '[role="group"] [role="button"]';
  p.caption({
    en: "Let go while it is still moving and it lands where it was heading",
    zh: "还在移动时松手，它会落到它要去的那一格",
  });
  await p.place({ x: 0.12, y: 0.25 });
  await p.move(parcel, { duration: 500 });
  await p.rest(250);
  p.press();
  await p.move(p.spot(parcel, 190, 0), { pace: "pass", peak: 1000, arc: 0 });
  p.release();
  await p.rest(1600);
  p.caption({ en: "Let go at rest and it settles into the cell under it", zh: "静止后松手，它就落进正下方的那一格" });
  await p.move(parcel, { duration: 450 });
  await p.rest(250);
  p.press();
  await p.move(p.spot(parcel, -150, 0), { duration: 900, arc: 0 });
  await p.rest(450);
  p.release();
  await p.rest(1400);
};

export default show;
