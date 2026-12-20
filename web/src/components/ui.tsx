// Small presentational pieces shared by every page.
export function PageHead({ title, lead, actions }: { title: string; lead?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-editorial text-[1.9rem] leading-tight text-[#24231e]">{title}</h1>
        {lead && <p className="mt-2 max-w-[68ch] text-[0.94rem] text-muted">{lead}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Section({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="mb-8">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-editorial text-[1.2rem] text-ink">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

const tones = { good: "var(--good)", warn: "var(--warn)", bad: "var(--bad)", info: "var(--navy)", muted: "var(--subtle)" } as const;
export type Tone = keyof typeof tones;

export function Badge({ tone = "muted", children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <span className="badge">
      <span className="dot" style={{ background: tones[tone] }} aria-hidden />
      {children}
    </span>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="card px-5 py-8 text-center text-[0.9rem] text-muted">{children}</div>;
}

export function TableWrap({ children }: { children: React.ReactNode }) {
  return <div className="card overflow-x-auto">{children}</div>;
}

export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  const words = name.replace(/^(TS\.|ThS\.|PGS\.|GS\.)\s*/, "").trim().split(/\s+/);
  const initials = (words.length > 1 ? words[words.length - 2][0] + words[words.length - 1][0] : words[0].slice(0, 2)).toUpperCase();
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-bronze-tint font-medium text-bronze-deep"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      aria-hidden
    >
      {initials}
    </span>
  );
}
