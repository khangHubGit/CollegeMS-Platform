"use client";

import jsQR from "jsqr";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export function QrScanner({ resolve, labels }: { resolve: (token: string) => Promise<string | null>; labels: { camera: string; upload: string; notFound: string } }) {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [on, setOn] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const stream = useRef<MediaStream | null>(null);

  async function found(text: string) {
    const id = await resolve(text);
    if (id) { stop(); router.push(`/app/people/${id}`); } else setErr(labels.notFound);
  }
  function decode(img: CanvasImageSource, w: number, h: number) {
    const c = canvas.current!;
    c.width = w; c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, w, h);
    return jsQR(ctx.getImageData(0, 0, w, h).data, w, h)?.data ?? null;
  }
  function stop() {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setOn(false);
  }
  async function start() {
    setErr(null);
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      video.current!.srcObject = stream.current;
      await video.current!.play();
      setOn(true);
    } catch (e) {
      setErr(String((e as Error).message));
    }
  }
  useEffect(() => {
    if (!on) return;
    let raf = 0, busy = false;
    const tick = async () => {
      const v = video.current;
      if (v && v.readyState >= 2 && !busy) {
        const text = decode(v, v.videoWidth, v.videoHeight);
        if (text) { busy = true; await found(text); busy = false; }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);
  useEffect(() => () => stop(), []);

  return (
    <div className="card max-w-[520px] space-y-4 p-5">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={on ? stop : start}>{labels.camera}</button>
        <label className="btn btn-outline">
          {labels.upload}
          <input type="file" accept="image/*" className="sr-only" onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setErr(null);
            const bmp = await createImageBitmap(f);
            const text = decode(bmp, bmp.width, bmp.height);
            if (text) await found(text); else setErr(labels.notFound);
          }} />
        </label>
      </div>
      <video ref={video} className={`w-full rounded-md bg-ink ${on ? "" : "hidden"}`} muted playsInline />
      <canvas ref={canvas} className="hidden" />
      {err && <p role="alert" className="msg-err">{err}</p>}
    </div>
  );
}
