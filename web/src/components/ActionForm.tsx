"use client";

import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import type { ActionResult } from "@/lib/result";

type Action = (prev: ActionResult, form: FormData) => Promise<ActionResult>;

/** A form bound to a server action; shows its error or success line under the fields. */
export function ActionForm({
  action, children, className, confirm, resetOnOk, inlineMessage = true,
}: {
  action: Action; children: React.ReactNode; className?: string; confirm?: string; resetOnOk?: boolean; inlineMessage?: boolean;
}) {
  const [state, run] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnOk) ref.current?.reset();
  }, [state, resetOnOk]);
  return (
    <form
      ref={ref}
      action={run}
      className={className}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {children}
      {inlineMessage && state?.error && <p role="alert" className="msg-err mt-2">{state.error}</p>}
      {inlineMessage && state?.ok && <p role="status" className="msg-ok mt-2">{state.ok}</p>}
      {state?.secret && (
        <p className="mt-2 rounded-md border border-line bg-inset px-3 py-2 text-[0.86rem]">
          <span className="mono select-all text-ink">{state.secret}</span>
        </p>
      )}
    </form>
  );
}

export function Submit({ children, className = "btn btn-primary", name, value }: { children: React.ReactNode; className?: string; name?: string; value?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} name={name} value={value} aria-busy={pending}>
      {children}
    </button>
  );
}
