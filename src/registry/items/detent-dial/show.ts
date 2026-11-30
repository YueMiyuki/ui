import type { PointerShowScript } from "@/site/pointer-show";

export const touch = true;

const show: PointerShowScript = async (p) => {
  const dial = p.stage.querySelector('[role="group"]');
  const knob = [...(dial?.querySelectorAll("div") ?? [])].find((d) => {
    const r = d.getBoundingClientRect();
    return r.width > 70 && Math.abs(r.width - r.height) < 4;
  });
  if (!knob) return;
  const turn = (from: number, to: number, ms: number) => {
    const r = knob.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const radius = Math.min(r.width, r.height) * 0.34;
    return p.trace(ms, (t) => {
      const a = ((from + (to - from) * t) * Math.PI) / 180;
      return { x: cx + Math.sin(a) * radius, y: cy - Math.cos(a) * radius };
    });
  };
  p.caption({ en: "Turn it quickly and it drops through the notches", zh: "快速转动，它一格一格地落下去" });
  await p.place({ sel: knob, x: 0.5, y: 0.2 });
  await turn(-40, -40, 200);
  p.press();
  await turn(-40, 60, 480);
  await p.rest(300);
  p.release();
  await p.rest(900);
  p.caption({ en: "Turn slowly and each notch takes more of the hand", zh: "慢慢转动，每一格都需要手转得更多" });
  await turn(60, 60, 200);
  p.press();
  await turn(60, -40, 3000);
  await p.rest(300);
  p.release();
  await p.rest(1100);
};

export default show;
