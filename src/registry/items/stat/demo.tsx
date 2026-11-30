"use client";

import { MountainSnow, Snowflake, Timer, Users } from "lucide-react";
import { Stat, StatGroup } from "@/components/miyuki-ui/stat";

export default function StatDemo() {
  return (
    <StatGroup aria-label="Hakuba Happo-one at 10:40" className="w-full max-w-4xl">
      <Stat label="Visitors today" value="3,284" delta={12.4} deltaLabel="vs last Saturday" icon={<Users />} />
      <Stat label="Lift queue" value="6" unit="min" delta={-25} invert deltaLabel="since 09:00" icon={<Timer />} />
      <Stat label="Snow depth" value="182" unit="cm" delta={-2.1} deltaLabel="since yesterday" icon={<Snowflake />} />
      <Stat label="Runs open" value="41" unit="of 52" delta={0} deltaLabel="as yesterday" icon={<MountainSnow />} />
    </StatGroup>
  );
}
