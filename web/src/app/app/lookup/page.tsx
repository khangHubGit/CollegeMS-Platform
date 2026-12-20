import { QrScanner } from "@/components/QrScanner";
import { PageHead } from "@/components/ui";
import { getDict } from "@/lib/i18n";
import { requireSession } from "@/lib/session";
import { resolveQr } from "./actions";

export const metadata = { title: "Scan QR" };

export default async function Lookup() {
  await requireSession(["admin"]);
  const { t } = await getDict();
  return (
    <>
      <PageHead title={t.admin.lookupTitle} lead={t.admin.lookupLead} />
      <QrScanner resolve={resolveQr} labels={{ camera: t.admin.camera, upload: t.admin.upload, notFound: t.admin.notFound }} />
    </>
  );
}
