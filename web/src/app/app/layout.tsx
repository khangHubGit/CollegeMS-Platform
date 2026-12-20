import { AppShell } from "@/components/AppShell";
import { requireSession } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await requireSession();
  return <AppShell s={s}>{children}</AppShell>;
}
