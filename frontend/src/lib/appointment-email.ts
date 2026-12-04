import { sendEmail, type SendEmailResult } from "@/lib/email";
import { fmtDate } from "@/lib/format";
import { getAppOrigin } from "@/lib/password-reset";

export type AppointmentEmailInput = {
  patientUserEmail: string;
  patientName?: string | null;
  clinicianName?: string | null;
  scheduledFor: string;
  title: string;
  mode?: string | null;
};

function modeLabel(mode?: string | null) {
  if (mode === "phone") return "Phone";
  if (mode === "video") return "Video";
  if (mode === "in_clinic") return "In clinic";
  return mode?.trim() || "In clinic";
}

function buildBodies(kind: "confirmation" | "reminder", appt: AppointmentEmailInput) {
  const when = fmtDate(appt.scheduledFor);
  const mode = modeLabel(appt.mode);
  const clinician = appt.clinicianName?.trim() || "your dietitian";
  const portalUrl = `${getAppOrigin()}/portal`;
  const greeting = appt.patientName?.trim()
    ? `Hello ${appt.patientName.trim()},`
    : "Hello,";

  const lead =
    kind === "confirmation"
      ? "Your NutriCare appointment has been scheduled."
      : "This is a reminder that you have a NutriCare appointment tomorrow.";

  const text = [
    greeting,
    "",
    lead,
    "",
    `Title: ${appt.title}`,
    `Date: ${when}`,
    `Mode: ${mode}`,
    `Clinician: ${clinician}`,
    "",
    `View your care in the patient portal: ${portalUrl}`,
    "",
    "If you need to reschedule, contact your clinic.",
  ].join("\n");

  const html = `
    <p>${greeting}</p>
    <p>${lead}</p>
    <ul>
      <li><strong>Title:</strong> ${appt.title}</li>
      <li><strong>Date:</strong> ${when}</li>
      <li><strong>Mode:</strong> ${mode}</li>
      <li><strong>Clinician:</strong> ${clinician}</li>
    </ul>
    <p><a href="${portalUrl}" style="display:inline-block;padding:12px 20px;background:#166534;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600">Open my care</a></p>
    <p style="color:#666;font-size:14px">If you need to reschedule, contact your clinic.</p>
  `.trim();

  return { text, html };
}

export async function sendAppointmentConfirmation(
  appt: AppointmentEmailInput,
): Promise<SendEmailResult> {
  const { text, html } = buildBodies("confirmation", appt);
  return sendEmail({
    to: appt.patientUserEmail,
    subject: `Appointment confirmed: ${appt.title}`,
    text,
    html,
  });
}

export async function sendAppointmentReminder(
  appt: AppointmentEmailInput,
): Promise<SendEmailResult> {
  const { text, html } = buildBodies("reminder", appt);
  return sendEmail({
    to: appt.patientUserEmail,
    subject: `Reminder: ${appt.title} tomorrow`,
    text,
    html,
  });
}
