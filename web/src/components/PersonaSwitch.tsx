"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

type Persona = { member_id: string; code: string; full_name: string; role: "admin" | "lecturer" | "student" };

export function PersonaSwitch({
  personas, current, labels, switchTo,
}: {
  personas: Persona[]; current: string; labels: Record<Persona["role"], string>; switchTo: (id: string) => Promise<void>;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const groups = (["admin", "lecturer", "student"] as const).map((r) => ({ r, list: personas.filter((p) => p.role === r) }));
  return (
    <select
      aria-label="Persona"
      className="field h-8 w-auto max-w-[260px] py-0 text-[0.84rem]"
      value={current}
      disabled={pending}
      onChange={(e) => {
        const id = e.target.value;
        start(async () => {
          await switchTo(id);
          router.push("/app");
          router.refresh();
        });
      }}
    >
      {groups.map(({ r, list }) => (
        <optgroup key={r} label={labels[r]}>
          {list.map((p) => (
            <option key={p.member_id} value={p.member_id}>
              {p.code} · {p.full_name}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
