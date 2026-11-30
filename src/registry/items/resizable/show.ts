import type { PointerShowScript } from "@/site/pointer-show";

export const touch = true;

const show: PointerShowScript = async (p) => {
  const handle = '[role="separator"]';
  p.caption({ en: "Drag a handle slowly to size a panel finely", zh: "慢慢拖动分隔条，精细地调整面板大小" });
  await p.place({ x: 0.5, y: 0.5 });
  await p.move(handle, { duration: 600 });
  await p.rest(300);
  p.press();
  await p.move(p.spot(handle, 70), { pace: "pass", peak: 36, arc: 0 });
  await p.rest(300);
  p.release();
  await p.rest(800);
  p.caption({ en: "Flick it toward the folders and they fold away", zh: "朝文件夹方向一甩，它们就收起来了" });
  await p.move(handle, { duration: 300 });
  await p.rest(250);
  p.press();
  await p.move(p.spot(handle, -110), { pace: "pass", peak: 1400, arc: 0 });
  p.release();
  await p.rest(1500);
  p.caption({ en: "Flick it back and they return to the size they had", zh: "再往回一甩，它们恢复原来的大小" });
  await p.move(handle, { duration: 400 });
  await p.rest(250);
  p.press();
  await p.move(p.spot(handle, 110), { pace: "pass", peak: 1400, arc: 0 });
  p.release();
  await p.rest(1500);
};

export default show;
