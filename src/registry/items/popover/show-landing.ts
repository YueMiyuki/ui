import type { PointerShowScript } from "@/site/pointer-show";

const face = (name: string) => `button[aria-label="${name}"], button:has(img[alt="${name}"])`;

const show: PointerShowScript = async (p) => {
  const faces = p.stage.querySelectorAll("[data-pointer-landing]");
  p.caption({ en: "Brush past the faces and nothing opens", zh: "指针从头像上掠过，什么都不会打开" });
  await p.place({ x: 0.1, y: 0.36 });
  await p.rest(250);
  await p.move({ x: 0.9, y: 0.38 }, { pace: "pass", peak: 1300 });
  await p.rest(600);
  p.caption({ en: "Rest on one and its card opens", zh: "停在其中一个上，卡片就会打开" });
  await p.move(faces[0] ?? face("Aiko Tanaka"));
  await p.rest(1300);
  p.caption({ en: "Move to the next and it opens straight away", zh: "移到下一个，它立刻打开" });
  await p.move(faces[2] ?? faces[0]);
  await p.rest(1200);
  await p.move(faces[1] ?? faces[0]);
  await p.rest(1200);
};

export default show;
