import type { PointerShowScript } from "@/site/pointer-show";

const tap = async (p: Parameters<PointerShowScript>[0]) => {
  await p.rest(60);
  p.press();
  await p.rest(70);
  p.release();
};

const seat = (id: string) => `[data-seat$="-${id}"]`;

const show: PointerShowScript = async (p) => {
  p.caption({
    en: "Hurry to a seat and the press lands in the aisle just past it",
    zh: "匆忙去点一个座位，按下的位置却落在它旁边的过道上",
  });
  await p.place({ sel: seat("3B"), x: -6, y: -2 });
  await p.rest(400);
  await p.move({ sel: seat("3B"), x: 1, dx: 9, y: 0.5 }, { peak: 1700, arc: 0.02 });
  await tap(p);
  p.caption({ en: "It still takes the seat the pointer had just passed", zh: "它仍然选中了指针刚刚经过的那个座位" });
  await p.rest(1700);
  await p.move({ sel: seat("5D"), x: 5, y: 3 }, { duration: 500 });
  await p.rest(300);
  await p.move({ sel: seat("4C"), x: 0, dx: -9, y: 0.5 }, { peak: 1700, arc: 0.02 });
  await tap(p);
  await p.rest(1800);
};

export default show;
