import "server-only";

type Mail = { to: string; subject: string; text: string; html: string };

/**
 * Sends through the Resend HTTP API when RESEND_API_KEY and EMAIL_FROM are set.
 * Without them, development logs the message to the server console; production logs an error and sends nothing.
 * Returns whether the message was handed off.
 */
export async function sendMail(m: Mail): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (key && from) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [m.to], subject: m.subject, html: m.html, text: m.text }),
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) return true;
      console.error(`[PharmaTrace] Email send failed: HTTP ${res.status}`);
    } catch (e) {
      console.error(`[PharmaTrace] Email send failed: ${(e as Error).name}`);
    }
    return false;
  }
  if (process.env.NODE_ENV !== "production") {
    console.info(`[PharmaTrace] Email (not sent – no provider configured) to ${m.to}: ${m.subject}\n${m.text}`);
    return true;
  }
  console.error("[PharmaTrace] Email is not configured: set RESEND_API_KEY and EMAIL_FROM.");
  return false;
}
