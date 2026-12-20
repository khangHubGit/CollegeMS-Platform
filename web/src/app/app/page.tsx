import { AdminHome } from "@/components/home/AdminHome";
import { LecturerHome } from "@/components/home/LecturerHome";
import { StudentHome } from "@/components/home/StudentHome";
import { requireSession } from "@/lib/session";

export default async function Home({ searchParams }: { searchParams: Promise<{ term?: string }> }) {
  const s = await requireSession();
  const { term } = await searchParams;
  if (s.role === "admin") return <AdminHome s={s} termId={term} />;
  if (s.role === "lecturer") return <LecturerHome s={s} />;
  return <StudentHome s={s} />;
}
