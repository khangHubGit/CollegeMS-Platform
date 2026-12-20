import { Logo } from "./Logo";
import { LangSwitch } from "./LangSwitch";

export function AuthPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex h-[60px] w-full max-w-[1120px] items-center justify-between px-5">
        <Logo />
        <LangSwitch />
      </header>
      <main className="flex flex-1 items-start justify-center px-5 pt-10 pb-20">{children}</main>
    </div>
  );
}
