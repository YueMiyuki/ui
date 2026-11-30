import type { PointerShowScript } from "@/site/pointer-show";

export const auto = false;

const show: PointerShowScript = async (p) => {
  const confirm = "[data-miyuki-popconfirm-guard]";
  const rows = () => p.stage.querySelectorAll("li button");
  p.caption({ en: "A press on Cancel asks first, right beside the button", zh: "按下“Cancel”，它先在按钮旁边问一句" });
  await p.place({ x: 0.3, y: 0.8 });
  await p.click(rows()[1], { duration: 650 });
  await p.until(() => p.find(confirm), 1200);
  p.caption({
    en: "A hasty press on the answer, before you could read it, is ignored",
    zh: "还没看清就匆忙按下的确认会被忽略",
  });
  await p.move(confirm, { duration: 160 });
  p.press();
  await p.rest(70);
  p.release();
  const still = p.find(confirm) !== null;
  p.note(
    still ? { en: "Ignored", zh: "已忽略" } : { en: "Went through", zh: "已生效" },
    confirm,
    still ? "plain" : "bad",
    "below",
  );
  await p.rest(1700);
  p.note(null);
  p.caption({ en: "Press again once you have read it and it goes through", zh: "看清之后再按一次，就会生效" });
  await p.click();
  await p.rest(1600);
  p.caption({
    en: "Or keep it: the other button is always the safe one",
    zh: "也可以保留：另一个按钮始终是安全的选择",
  });
  await p.click(rows()[0], { duration: 650 });
  await p.until(() => p.find(confirm), 1200);
  await p.rest(900);
  await p.click({ sel: '[role="alertdialog"] button', text: "Keep" }, { duration: 500 });
  await p.rest(1200);
};

export default show;
