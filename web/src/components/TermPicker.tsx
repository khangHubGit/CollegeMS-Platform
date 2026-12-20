import Link from "next/link";
import type { Term } from "@/lib/terms";

export function TermPicker({ terms, current, base, label }: { terms: Term[]; current: Term | null; base: string; label: string }) {
  if (terms.length < 2) return null;
  return (
    <div className="flex items-center gap-1.5 text-[0.84rem]" role="group" aria-label={label}>
      <span className="text-subtle">{label}:</span>
      {terms.map((t) => (
        <Link
          key={t.id}
          href={`${base}?term=${t.id}`}
          aria-current={t.id === current?.id ? "page" : undefined}
          className={`rounded-md px-2 py-1 ${t.id === current?.id ? "bg-white font-medium text-ink shadow-[inset_0_0_0_1px_var(--line)]" : "text-muted hover:text-ink"}`}
        >
          {t.name}
        </Link>
      ))}
    </div>
  );
}
