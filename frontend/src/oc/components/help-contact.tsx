import { HELP_EMAIL, HELP_WHATSAPP_SPACED, HELP_WHATSAPP_URL } from "@/oc/lib/contact";

/** "Need help?" line with the OfficialCare email and WhatsApp number. */
export function HelpContact({ auth = false }: { auth?: boolean }) {
  const cls = auth ? "au-a" : "font-semibold text-brand-800 underline";
  return (
    <>
      Need help? Email <a href={`mailto:${HELP_EMAIL}`} className={cls}>{HELP_EMAIL}</a> or WhatsApp{" "}
      <a href={HELP_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={cls}>{HELP_WHATSAPP_SPACED}</a>.
    </>
  );
}
