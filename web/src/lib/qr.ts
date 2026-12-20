import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import QRCode from "qrcode";

// BR-21: the card's QR code holds a signed token, not the bare student code, so a
// printed code cannot be edited to point at someone else.
const secret = () => process.env.QR_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "dev";
const sig = (id: string) => createHmac("sha256", secret()).update(id).digest("base64url").slice(0, 22);

export const qrToken = (memberId: string) => `cms1:${memberId}.${sig(memberId)}`;

export function verifyQr(token: string): string | null {
  const m = /^cms1:([0-9a-f-]{36})\.([A-Za-z0-9_-]{22})$/.exec(token.trim());
  if (!m) return null;
  const a = Buffer.from(sig(m[1])), b = Buffer.from(m[2]);
  return a.length === b.length && timingSafeEqual(a, b) ? m[1] : null;
}

export function qrSvg(memberId: string) {
  return QRCode.toString(qrToken(memberId), { type: "svg", margin: 1, color: { dark: "#1e3a5f", light: "#ffffff" } });
}
