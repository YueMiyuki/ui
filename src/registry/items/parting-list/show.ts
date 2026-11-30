import type { PointerShowScript } from "@/site/pointer-show";

export const touch = true;

const show: PointerShowScript = async (p) => {
  const grip = (name: string) => `button[aria-label="Move ${name}"]`;
  p.caption({ en: "Carry a row and the others part round it", zh: "拖着一行移动，其他行会为它让开" });
  await p.place({ x: 0.12, y: 0.2 });
  await p.move(grip("Kiso"), { duration: 500 });
  await p.rest(250);
  p.press();
  await p.move(p.spot(grip("Kiso"), 6, 200), { duration: 1100, arc: 0.03 });
  await p.rest(450);
  p.release();
  await p.rest(1300);
  p.caption({ en: "Throw it and it lands where it was heading", zh: "把它甩出去，它会落到它要去的位置" });
  await p.move(grip("Aomori"), { duration: 600 });
  await p.rest(250);
  p.press();
  await p.move(p.spot(grip("Aomori"), 4, -190), { pace: "pass", peak: 950, arc: 0 });
  p.release();
  await p.rest(1700);
};

export default show;
