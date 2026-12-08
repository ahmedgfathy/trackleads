/**
 * Mail abstraction.
 * - With RESEND_API_KEY set: sends real email via the Resend HTTP API.
 * - Without it (development): logs the message to the server console so the
 *   flow stays fully functional locally. Swap in another provider here later.
 */
type Mail = { to: string; subject: string; text: string };

export async function sendMail({ to, subject, text }: Mail): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;

  if (apiKey) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.MAIL_FROM || "Track Leads <onboarding@resend.dev>",
        to: [to],
        subject,
        text,
      }),
    });
    if (!res.ok) {
      console.error(`[mailer] failed (${res.status}): ${await res.text()}`);
    }
    return;
  }

  console.log(
    [
      "",
      "────────────────────────────────────────",
      `📧 [mailer] To: ${to}`,
      `   Subject: ${subject}`,
      "",
      text,
      "────────────────────────────────────────",
    ].join("\n"),
  );
}
