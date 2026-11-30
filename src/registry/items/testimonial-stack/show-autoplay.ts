import type { PointerShowScript } from "@/site/pointer-show";

const show: PointerShowScript = async (p) => {
  const stack = "[data-pointer-landing]";
  p.caption({ en: "A pointer passing over does not hold the next one back", zh: "指针只是经过，不会拦住下一条" });
  await p.place({ sel: stack, x: 0.05, y: 0.2 });
  await p.rest(500);
  await p.move({ sel: stack, x: 0.95, y: 0.75 }, { pace: "pass", peak: 1300, arc: 0 });
  await p.rest(3200);
  p.caption({ en: "Settle on it and it stays for as long as you read", zh: "停在上面，你读多久它就留多久" });
  await p.move({ sel: stack, x: 0.4, y: 0.4 }, { duration: 800 });
  await p.rest(5200);
  p.caption({ en: "Leave and it moves on", zh: "离开后，它继续往下播放" });
  await p.move({ sel: stack, x: 0.9, y: 1.12 }, { duration: 700 });
  await p.rest(3200);
};

export default show;
