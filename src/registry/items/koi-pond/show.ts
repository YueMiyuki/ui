import type { PointerShowScript } from "@/site/pointer-show";

const show: PointerShowScript = async (p) => {
  p.caption({ en: "Rest the pointer and the koi come to circle it", zh: "指针停下来，锦鲤会游过来绕着它转" });
  await p.place({ x: 0.3, y: 0.7 });
  await p.move({ x: 0.5, y: 0.5 }, { duration: 900 });
  await p.rest(3200);
  p.caption({ en: "Cut across fast and they scatter from the wake", zh: "快速划过，它们被尾迹惊散" });
  await p.move({ x: 0.92, y: 0.3 }, { peak: 1800 });
  await p.move({ x: 0.1, y: 0.66 }, { peak: 1900 });
  await p.rest(1500);
  await p.move({ x: 0.6, y: 0.45 }, { duration: 900 });
  await p.rest(2200);
};

export default show;
