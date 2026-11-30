import type { PointerShowScript } from "@/site/pointer-show";

const show: PointerShowScript = async (p) => {
  p.caption({ en: "A slow pointer drops rings as it goes", zh: "指针慢慢移动，一路落下一圈圈涟漪" });
  await p.place({ x: 0.2, y: 0.62 });
  await p.rest(500);
  await p.move({ x: 0.46, y: 0.5 }, { pace: "pass", peak: 110, arc: 0.1 });
  await p.rest(900);
  p.caption({ en: "A fast one cuts a wake", zh: "指针快速划过，拖出一道尾迹" });
  await p.move({ x: 0.9, y: 0.34 }, { peak: 1700 });
  await p.move({ x: 0.14, y: 0.72 }, { peak: 1900 });
  await p.rest(800);
  p.caption({ en: "A press drops a stone", zh: "按一下，就像扔下一颗石子" });
  await p.click({ x: 0.5, y: 0.5 }, { duration: 600 });
  await p.rest(1800);
};

export default show;
