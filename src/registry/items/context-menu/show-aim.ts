import type { Performer, PointerShowScript } from "@/site/pointer-show";

export const auto = false;

const NS = "http://www.w3.org/2000/svg";

function corridor(p: Performer) {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "absolute top-0 left-0 size-px overflow-visible");
  const shape = document.createElementNS(NS, "polygon");
  shape.setAttribute("fill", "var(--foreground)");
  shape.setAttribute("fill-opacity", "0.06");
  shape.setAttribute("stroke", "var(--foreground)");
  shape.setAttribute("stroke-opacity", "0.5");
  shape.setAttribute("stroke-width", "1");
  shape.setAttribute("stroke-linejoin", "round");
  svg.append(shape);
  p.layer.prepend(svg);
  const state = { on: false };
  const stop = p.each(() => {
    const subs = document.querySelectorAll('[data-trigger="SubmenuTrigger"]');
    const sub = subs[subs.length - 1];
    const menu = document.querySelector('[role="menu"]');
    const m = menu?.getBoundingClientRect();
    const inside = m && p.x >= m.left && p.x <= m.right && p.y >= m.top && p.y <= m.bottom;
    if (!state.on || !sub || !inside) {
      shape.setAttribute("points", "");
      return;
    }
    const s = sub.getBoundingClientRect();
    shape.setAttribute("points", `${p.x},${p.y} ${s.left},${s.top} ${s.left},${s.bottom}`);
  });
  return {
    state,
    remove() {
      stop();
      svg.remove();
    },
  };
}

const opened = () => document.querySelector('[role="menu"]') !== null;
const item = (text: string) => ({ sel: '[role="menuitem"]', text });

async function close(p: Performer) {
  for (let i = 0; i < 3 && opened(); i++) {
    p.key("Escape");
    await p.rest(180);
  }
  await p.until(() => !opened(), 600);
}

async function reach(p: Performer) {
  await p.menu({ sel: ".border-dashed", x: 0.46, y: 0.1 });
  await p.until(opened, 1200);
  await p.rest(350);
  await p.move(item("Share"), { duration: 520 });
  await p.until(() => p.find(item("Invite people")), 1200);
  await p.rest(380);
  await p.move(item("Invite people"), { duration: 560, arc: 0 });
  await p.rest(260);
  return p.find(item("Invite people")) !== null;
}

const show: PointerShowScript = async (p) => {
  const guide = corridor(p);
  try {
    const toggle = '[role="switch"], input[type="checkbox"]';
    const isOn = () => {
      const el = p.find(toggle);
      return el instanceof HTMLInputElement ? el.checked : el?.getAttribute("aria-checked") === "true";
    };
    await p.place({ x: 0.5, y: 0.08 });
    if (isOn()) await p.click({ sel: "label" });
    p.caption({
      en: "Aim off: crossing another item on the way closes the list",
      zh: "关闭瞄准：途中经过别的菜单项，列表就关了",
    });
    await p.rest(500);
    const kept = await reach(p);
    p.note(
      kept
        ? { en: "Share stayed open", zh: "“Share”保持打开" }
        : { en: "Share closed on the way", zh: "“Share”在半路关闭了" },
      undefined,
      kept ? "good" : "bad",
    );
    await p.rest(1300);
    p.note(null);
    await close(p);

    await p.click({ sel: "label" });
    guide.state.on = true;
    p.caption({
      en: "Aim on: the list holds while the pointer heads for it",
      zh: "开启瞄准：指针朝列表移动时，列表保持打开",
    });
    await p.rest(500);
    const held = await reach(p);
    p.note(
      held
        ? { en: "Share stayed open", zh: "“Share”保持打开" }
        : { en: "Share closed on the way", zh: "“Share”在半路关闭了" },
      item("Copy link"),
      held ? "good" : "bad",
    );
    await p.rest(1400);
    p.note(null);

    p.caption({
      en: "Change your mind and rest on another item: it takes over",
      zh: "改变主意，停在另一项上：它立刻接手",
    });
    await p.move(item("Share"), { duration: 420 });
    await p.until(() => p.find(item("Invite people")), 1400);
    await p.rest(350);
    await p.move({ ...item("Move to"), x: 0.82 }, { duration: 300, arc: 0 });
    await p.until(() => p.find(item("Field notes")), 1800);
    p.note({ en: "Move to took over", zh: "“Move to”接手了" }, item("Reports"), "good");
    await p.rest(1300);
    p.note(null);
    await close(p);
  } finally {
    guide.remove();
  }
};

export default show;
