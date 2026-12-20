import Link from "next/link";
import { LangSwitch } from "@/components/LangSwitch";
import { Logo } from "@/components/Logo";
import { getDict } from "@/lib/i18n";
import { getSession } from "@/lib/session";

export default async function Landing({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const { t } = await getDict();
  const s = await getSession();
  const busy = (await searchParams).demo === "busy";
  const L = t.landing;
  const DemoButton = ({ className = "btn btn-primary" }: { className?: string }) => (
    <form action="/demo" method="post"><button className={className}>{L.ctaDemo}</button></form>
  );
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-line bg-paper/95 backdrop-blur">
        <nav className="mx-auto flex h-[60px] max-w-[1120px] items-center gap-6 px-5 text-[0.88rem]">
          <span className="mr-auto"><Logo /></span>
          <a href="#roles" className="hidden text-muted hover:text-ink sm:inline">{t.nav.features}</a>
          <a href="#rules" className="hidden text-muted hover:text-ink sm:inline">{t.nav.rules}</a>
          <a href="#story" className="hidden text-muted hover:text-ink md:inline">{t.nav.story}</a>
          <LangSwitch />
          {s ? <Link href="/app" className="btn btn-primary btn-sm">{t.nav.app}</Link> : <Link href="/login" className="whitespace-nowrap text-ink hover:text-bronze">{t.nav.signIn}</Link>}
        </nav>
      </header>

      <main>
        <section className="mx-auto max-w-[1120px] px-5 pt-16 pb-14 md:pt-24">
          <p className="eyebrow">{L.eyebrow}</p>
          <h1 className="mt-4 max-w-[22ch] font-editorial text-[2.3rem] leading-[1.12] text-[#24231e] md:text-[3.1rem]">{L.h1}</h1>
          <p className="mt-5 max-w-[62ch] text-[1.02rem] leading-relaxed text-muted">{L.lead}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <DemoButton />
            <Link href="/signup" className="btn btn-outline">{L.ctaCreate}</Link>
          </div>
          <p className="mt-4 max-w-[62ch] text-[0.86rem] text-subtle">{L.demoNote}</p>
          {busy && <p role="alert" className="msg-err mt-3">{t.errors["BR-24"]}</p>}
        </section>

        <section id="roles" className="border-y border-line bg-paper-subtle/60">
          <div className="mx-auto max-w-[1120px] px-5 py-16">
            <h2 className="font-editorial text-[1.8rem] text-[#24231e]">{L.rolesTitle}</h2>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {L.roles.map((r, i) => (
                <div key={r.t} className="card p-6">
                  <p className="mono text-bronze">0{i + 1}</p>
                  <h3 className="mt-2 font-editorial text-[1.25rem]">{r.t}</h3>
                  <p className="mt-2 text-[0.92rem] leading-relaxed text-muted">{r.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="rules" className="mx-auto max-w-[1120px] px-5 py-16">
          <div className="grid gap-10 md:grid-cols-[1fr_1.2fr]">
            <div>
              <h2 className="font-editorial text-[1.8rem] text-[#24231e]">{L.rulesTitle}</h2>
              <p className="mt-3 text-[0.95rem] leading-relaxed text-muted">{L.rulesLead}</p>
              <p className="note-box mt-5">{L.testsNote}</p>
            </div>
            <ul className="card divide-y divide-line">
              {L.rules.map((r) => (
                <li key={r.c} className="flex gap-4 px-5 py-3.5">
                  <span className="mono w-[52px] shrink-0 pt-0.5 text-bronze">{r.c}</span>
                  <span className="text-[0.92rem] text-ink-soft">{r.t}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="story" className="border-t border-line bg-paper-subtle/60">
          <div className="mx-auto max-w-[1120px] px-5 py-16">
            <h2 className="font-editorial text-[1.8rem] text-[#24231e]">{L.storyTitle}</h2>
            <ol className="mt-8 grid gap-4 md:grid-cols-3">
              {L.story.map((x) => (
                <li key={x.k} className="quote-rule">
                  <p className="mono text-[0.8rem] text-bronze">{x.k}</p>
                  <p className="mt-1 font-medium text-ink">{x.t}</p>
                  <p className="mt-1 text-[0.9rem] leading-relaxed text-muted">{x.d}</p>
                </li>
              ))}
            </ol>
            <div className="mt-10"><DemoButton /></div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1120px] flex-col gap-3 px-5 py-10 text-[0.86rem] text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>{L.footer}</p>
          <div className="flex gap-5">
            <a className="link" href="https://nguyentrankhang.vercel.app" target="_blank" rel="noopener">{L.portfolio}</a>
            <a className="link" href="https://github.com/khangHubGit/CollegeMS-Platform" target="_blank" rel="noopener">{L.source}</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
