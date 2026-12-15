export type SendEmailAttachment = {
  filename: string;
  /** Base64-encoded file contents (Resend API). */
  content: string;
  contentType?: string;
};

export type SendEmailInput = {
  to: string;
  subject: string;
  text: string;
  html: string;
  attachments?: SendEmailAttachment[];
};

export type SendEmailResult =
  | { sent: true; development: boolean }
  | { sent: false; reason: "missing_config" | "provider_error" };

/**
 * Deliver transactional email via Resend.
 * In non-production, missing RESEND_API_KEY / EMAIL_FROM logs the message
 * and returns success so local auth flows still work.
 */
export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;

  if (!apiKey || !from) {
    if (process.env.NODE_ENV !== "production") {
      console.info(
        `[email] Dev fallback (no Resend config). To: ${input.to}\nSubject: ${input.subject}\n${input.text}`,
      );
      return { sent: true, development: true };
    }
    console.error("[email] RESEND_API_KEY and EMAIL_FROM must be configured");
    return { sent: false, reason: "missing_config" };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        text: input.text,
        html: input.html,
        ...(input.attachments?.length
          ? {
              attachments: input.attachments.map((file) => ({
                filename: file.filename,
                content: file.content,
                content_type: file.contentType,
              })),
            }
          : {}),
      }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      console.error(
        "[email] Resend rejected the message:",
        response.status,
        body.slice(0, 500),
      );
      return { sent: false, reason: "provider_error" };
    }

    return { sent: true, development: false };
  } catch (error) {
    console.error("[email] Resend request failed:", error);
    return { sent: false, reason: "provider_error" };
  }
}
