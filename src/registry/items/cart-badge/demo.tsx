"use client";

import { useId, useState } from "react";
import { Button } from "@/components/miyuki-ui/button";
import { CartBadge, FlyToCart, useFlyToCart } from "@/components/miyuki-ui/cart-badge";
import { LinkButton } from "@/components/miyuki-ui/link-button";

const tins = [
  { id: "sencha", name: "Shizuoka sencha", price: "¥1,620", body: "oklch(0.62 0.11 152)", lid: "oklch(0.5 0.1 152)" },
  { id: "hojicha", name: "Roasted hōjicha", price: "¥1,380", body: "oklch(0.56 0.1 42)", lid: "oklch(0.45 0.09 40)" },
  {
    id: "genmaicha",
    name: "Genmaicha with matcha",
    price: "¥1,240",
    body: "oklch(0.52 0.09 258)",
    lid: "oklch(0.42 0.08 258)",
  },
];

function Tin({ body, lid }: { body: string; lid: string }) {
  const shade = useId();

  return (
    <svg viewBox="0 0 40 48" aria-hidden="true" className="h-12 w-10 shrink-0">
      <defs>
        <linearGradient id={shade} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="white" stopOpacity="0.22" />
          <stop offset="0.35" stopColor="white" stopOpacity="0" />
          <stop offset="1" stopColor="black" stopOpacity="0.22" />
        </linearGradient>
      </defs>
      <ellipse
        cx="20"
        cy="45.5"
        rx="13.5"
        ry="1.6"
        fill="currentColor"
        className="text-foreground/15 dark:text-black/45"
      />
      <rect x="7" y="12" width="26" height="32.5" rx="3" fill={body} />
      <rect x="7" y="22" width="26" height="13" fill="oklch(0.96 0.018 85)" />
      <circle cx="13.5" cy="28.5" r="3" fill={body} />
      <path d="M19 26.5H29M19 30.5H25.5" stroke={lid} strokeOpacity="0.7" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="7" y="12" width="26" height="32.5" rx="3" fill={`url(#${shade})`} />
      <rect x="5.5" y="5.5" width="29" height="8.5" rx="2.25" fill={lid} />
      <rect x="5.5" y="5.5" width="29" height="8.5" rx="2.25" fill={`url(#${shade})`} />
      <path d="M7.5 7.25H32.5" stroke="white" strokeOpacity="0.3" strokeLinecap="round" />
      <path d="M7 14.25H33" stroke="black" strokeOpacity="0.28" />
    </svg>
  );
}

function Tins({ onAdd }: { onAdd: () => void }) {
  const fly = useFlyToCart();

  return (
    <ul className="mt-4 divide-y divide-border border-y border-border">
      {tins.map((tin) => (
        <li key={tin.id} className="flex items-center gap-3 py-3">
          <Tin body={tin.body} lid={tin.lid} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">{tin.name}</p>
            <p className="text-[13px] text-muted-foreground tabular-nums">{tin.price}</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            aria-label={`Add ${tin.name}`}
            onPress={(e) => {
              onAdd();
              fly(e.target);
            }}
          >
            Add
          </Button>
        </li>
      ))}
    </ul>
  );
}
export default function CartBadgeDemo() {
  const [count, setCount] = useState(2);

  return (
    <FlyToCart className="w-full max-w-[400px] rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-foreground">Winter teas</h3>
          <p className="mt-0.5 text-[13px] text-muted-foreground">Packed in Uji this week</p>
        </div>
        <CartBadge count={count} />
      </div>
      <Tins onAdd={() => setCount((c) => c + 1)} />
      <div className="mt-3 flex justify-end">
        <LinkButton tone="muted" size="sm" isDisabled={count === 0} onPress={() => setCount(0)}>
          Empty basket
        </LinkButton>
      </div>
    </FlyToCart>
  );
}
