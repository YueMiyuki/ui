import type { PointerShowScript } from "@/site/pointer-show";

const cancel = "[data-booking-cancel]";

const show: PointerShowScript = async (p) => {
  const buttons = () => p.stage.querySelectorAll(cancel);
  p.caption({
    en: "A notice drops in as you arrive, and the list moves under the pointer",
    zh: "指针刚到，通知就落下来，列表在指针下方移动了",
  });
  await p.place({ x: 0.2, y: 0.62 });
  await p.rest(300);
  await p.click(buttons()[2], { duration: 520 });
  await p.rest(500);
  p.caption({
    en: "The guard caught that press: it landed on a button that had just slid there",
    zh: "保护拦下了这次按下：它落在了刚滑过来的按钮上",
  });
  await p.rest(2400);
  p.caption({ en: "Press again once things are still and it goes through", zh: "等一切静止后再按一次，就会生效" });
  await p.click();
  await p.rest(1600);
  p.caption({ en: "Guard off: the same slip cancels the wrong stay", zh: "关闭保护：同样的失误会取消错误的预订" });
  await p.click({ sel: '[role="radio"]', text: "Guard off" });
  await p.rest(1900);
  await p.move({ x: 0.2, y: 0.66 }, { duration: 500 });
  await p.click(buttons()[2], { duration: 520 });
  await p.rest(2200);
};

export default show;
