import { getDict } from "@/lib/i18n";
import { fmtDateTime } from "@/lib/format";
import type { Session } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { switchPersona } from "@/app/app/demo-actions";
import { LangSwitch } from "./LangSwitch";
import { Logo } from "./Logo";
import { PersonaSwitch } from "./PersonaSwitch";
import { SideNav, type NavItem } from "./SideNav";
import { Avatar } from "./ui";

export async function AppShell({ s, children }: { s: Session; children: React.ReactNode }) {
  const { t, lang } = await getDict();
  const n = t.nav2;
  const nav: Record<Session["role"], NavItem[]> = {
    student: [
      { href: "/app", label: n.overview, exact: true },
      { href: "/app/enroll", label: n.enroll },
      { href: "/app/schedule", label: n.schedule },
      { href: "/app/results", label: n.results },
      { href: "/app/tuition", label: n.tuition },
      { href: "/app/support", label: n.support },
    ],
    lecturer: [
      { href: "/app", label: n.overview, exact: true },
      { href: "/app/teaching", label: n.teaching },
      { href: "/app/grading", label: n.grading },
      { href: "/app/schedule", label: n.schedule },
      { href: "/app/reviews", label: n.reviews },
    ],
    admin: [
      { href: "/app", label: n.overview, exact: true },
      { href: "/app/courses", label: n.courses },
      { href: "/app/people", label: n.people },
      { href: "/app/tuition", label: n.tuition },
      { href: "/app/requests", label: n.requests },
      { href: "/app/incidents", label: n.incidents },
      { href: "/app/reviews", label: n.reviews },
      { href: "/app/terms", label: n.terms },
      { href: "/app/lookup", label: n.lookup },
      { href: "/app/audit", label: n.audit },
    ],
  };

  let personas: { member_id: string; code: string; full_name: string; role: Session["role"] }[] = [];
  if (s.institution.isSandbox) {
    const sb = await supabaseServer();
    const { data } = await sb.rpc("demo_personas");
    personas = (data ?? []) as typeof personas;
  }

  return (
    <div className="min-h-screen">
      {s.institution.isSandbox && (
        <div className="no-print border-b border-[#e7d3b4] bg-bronze-tint">
          <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-x-4 gap-y-2 px-5 py-2 text-[0.84rem] text-[#6b4a1f]">
            <span className="font-medium">{t.demo.bar}</span>
            <span className="hidden text-[#8a6a3c] sm:inline">
              {t.demo.expires} {fmtDateTime(s.institution.expiresAt, lang)}
            </span>
            <span className="ml-auto flex items-center gap-2">
              <span className="whitespace-nowrap">{t.demo.actingAs}</span>
              <PersonaSwitch personas={personas} current={s.memberId} labels={t.role} switchTo={switchPersona} />
            </span>
          </div>
        </div>
      )}
      <div className="md:grid md:grid-cols-[236px_1fr]">
        <aside className="no-print flex flex-col gap-3 border-b border-line bg-paper-subtle/60 px-3 py-3 md:sticky md:gap-6 md:py-5 md:top-0 md:h-screen md:border-r md:border-b-0">
          <div className="flex items-start justify-between gap-3 px-3">
            <div className="min-w-0">
              <Logo href="/app" compact />
              <p className="mt-1 truncate pl-[36px] text-[0.76rem] text-subtle">{s.institution.name}</p>
            </div>
            <div className="flex shrink-0 items-center gap-3 pt-1 md:hidden">
              <LangSwitch />
              <form action="/auth/signout" method="post">
                <button className="cursor-pointer text-[0.82rem] text-muted hover:text-ink">{s.institution.isSandbox ? t.demo.end : t.auth.signOut}</button>
              </form>
            </div>
          </div>
          <nav aria-label="App">
            <SideNav items={nav[s.role]} />
          </nav>
          <div className="mt-auto hidden space-y-3 px-3 md:block">
            <div className="flex items-center gap-2.5 border-t border-line pt-3">
              <Avatar name={s.fullName} />
              <div className="min-w-0">
                <p className="truncate text-[0.86rem] font-medium text-ink">{s.fullName}</p>
                <p className="truncate text-[0.75rem] text-subtle">{t.role[s.role]} · {s.code}</p>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <LangSwitch />
              <form action="/auth/signout" method="post">
                <button className="cursor-pointer text-[0.82rem] text-muted hover:text-ink">{s.institution.isSandbox ? t.demo.end : t.auth.signOut}</button>
              </form>
            </div>
          </div>
        </aside>
        <main className="min-w-0 px-5 py-8 md:px-10">
          <div className="mx-auto max-w-[1080px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
