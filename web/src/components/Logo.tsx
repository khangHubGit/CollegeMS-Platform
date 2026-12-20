import Image from "next/image";
import Link from "next/link";

export function Logo({ href = "/", compact = false }: { href?: string; compact?: boolean }) {
  return (
    <Link href={href} className="inline-flex min-w-0 items-center gap-2.5" aria-label="CollegeMS Platform">
      <Image src="/portrait-icon.png" alt="" width={26} height={26} className="shrink-0 rounded-full" />
      <span className={`whitespace-nowrap font-editorial font-semibold text-ink ${compact ? "text-[0.98rem]" : "text-[1.05rem]"}`}>
        CollegeMS<span className={compact ? "hidden" : "hidden sm:inline"}> Platform</span>
      </span>
    </Link>
  );
}
