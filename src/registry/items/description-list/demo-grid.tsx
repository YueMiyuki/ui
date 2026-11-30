"use client";

import { Badge } from "@/components/miyuki-ui/badge";
import { DescriptionItem, DescriptionList } from "@/components/miyuki-ui/description-list";
import { people } from "@/registry/lib/data";

const member = people[5];

export default function DescriptionListGridDemo() {
  return (
    <section className="w-full max-w-3xl rounded-xl border border-border bg-card p-6 shadow-sm">
      <div className="flex items-center gap-3.5">
        <img src={member.avatar} alt="" className="size-11 shrink-0 rounded-full bg-muted" />
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <div className="min-w-0">
            <h3 className="font-medium [text-box:trim-both_cap_alphabetic]">{member.name}</h3>
            <p className="mt-2 text-[13px] text-muted-foreground [text-box:trim-both_cap_alphabetic]">
              {member.role}, Happo-one
            </p>
          </div>
          <Badge tone="brand">Season member</Badge>
        </div>
      </div>
      <DescriptionList layout="grid" columns={3} divided className="mt-6">
        <DescriptionItem term="Member number">KZ-20471</DescriptionItem>
        <DescriptionItem term="Member since">March 2019</DescriptionItem>
        <DescriptionItem term="Pass">All lifts, season 2026–27</DescriptionItem>
        <DescriptionItem term="Email">{member.email}</DescriptionItem>
        <DescriptionItem term="Phone">+81 90 4127 3381</DescriptionItem>
        <DescriptionItem term="Avalanche course">Level 2, valid to April 2027</DescriptionItem>
        <DescriptionItem term="Emergency contact" span={2}>
          Ingrid Solberg, +47 412 88 301
        </DescriptionItem>
        <DescriptionItem term="Locker">B-114, base station</DescriptionItem>
        <DescriptionItem term="Notes" span="full">
          Carries a transceiver, probe and shovel on every patrol. Prefers the first chair on powder days and the
          Kokusai run when the upper lifts are on wind hold.
        </DescriptionItem>
      </DescriptionList>
    </section>
  );
}
