import type { PointerShowScript } from "@/site/pointer-show";

export const touch = true;

const show: PointerShowScript = async (p) => {
  const del = () =>
    [...p.stage.querySelectorAll("button")]
      .reverse()
      .find((b) => !b.matches("[data-inline-confirm-rest]") && /^Delete/.test(b.textContent?.trim() ?? "")) ?? null;
  p.caption({
    en: "It asks in place. A press that lands before you could read it is ignored",
    zh: "它就地询问。还没来得及看清就落下的按压会被忽略",
  });
  await p.place({ x: 0.25, y: 0.75 });
  await p.click("[data-inline-confirm-rest]", { duration: 600 });
  await p.until(del, 800);
  const hasty = del();
  if (hasty) {
    await p.move(hasty, { duration: 150 });
    p.press();
    await p.rest(70);
    p.release();
    p.note({ en: "Ignored", zh: "已忽略" }, hasty, "plain");
  }
  await p.rest(1500);
  p.note(null);
  p.caption({ en: "Hold Delete to mean it", zh: "按住“Delete”，表示你是认真的" });
  const held = del();
  if (held) {
    await p.move(held, { duration: 300 });
    await p.rest(500);
    p.press();
    await p.rest(1150);
    p.release();
  }
  await p.rest(1900);
  p.caption({ en: "For a few seconds it can be undone", zh: "几秒钟之内还可以撤销" });
  await p.click({ sel: "button", text: "Undo" }, { duration: 600 });
  await p.rest(2200);
};

export default show;
