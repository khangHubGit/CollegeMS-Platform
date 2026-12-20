"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string; exact?: boolean };

export function SideNav({ items, title }: { items: NavItem[]; title?: string }) {
  const path = usePathname();
  return (
    <div>
      {title && <p className="eyebrow mb-1.5 px-3">{title}</p>}
      <ul className="-mx-3 flex gap-1 overflow-x-auto px-3 pb-1 md:mx-0 md:block md:space-y-0.5 md:px-0 md:pb-0">
        {items.map((i) => {
          const active = i.exact ? path === i.href : path === i.href || path.startsWith(i.href + "/");
          return (
            <li key={i.href} className="shrink-0">
              <Link
                href={i.href}
                aria-current={active ? "page" : undefined}
                className={`block whitespace-nowrap rounded-md px-3 py-2 text-[0.88rem] ${active ? "bg-white font-medium text-ink shadow-[inset_0_0_0_1px_var(--line)]" : "text-muted hover:bg-white/60 hover:text-ink"}`}
              >
                {i.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
