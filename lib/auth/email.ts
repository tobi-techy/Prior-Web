/**
 * Transactional email for the console. Production sends through Resend; local dev and e2e write
 * each message to a file so a link can be followed without an inbox. Nothing prints a link or a
 * token to a log line.
 */
import { Resend } from "resend";
import { signInLink } from "./continue-link";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

export interface MagicLinkEmail {
  to: string;
  url: string;
}

export function magicLinkEmail({ to, url }: MagicLinkEmail): EmailMessage {
  const link = signInLink(url);
  return {
    to,
    subject: "Sign in to Prior",
    text: `Follow this link to sign in to Prior. It works once and expires in 10 minutes.\n\n${link}\n\nIf you did not ask for it, ignore this message.`,
    html: [
      '<div style="font-family:ui-sans-serif,system-ui,sans-serif;font-size:15px;line-height:1.6;color:#111">',
      "<p>Follow this link to sign in to Prior. It works once and expires in 10 minutes.</p>",
      `<p><a href="${escapeHtml(link)}" style="display:inline-block;padding:10px 16px;background:#111;color:#fff;border-radius:8px;text-decoration:none">Sign in to Prior</a></p>`,
      '<p style="color:#666;font-size:13px">If you did not ask for it, ignore this message.</p>',
      "</div>",
    ].join(""),
  };
}

export function resendSender(apiKey: string, from: string): EmailSender {
  const resend = new Resend(apiKey);
  return {
    async send(message) {
      const { error } = await resend.emails.send({
        from,
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
      });
      if (error) throw new Error(`Resend refused the message: ${error.message}`);
    },
  };
}

/**
 * Appends one JSON line per message. Used with EMAIL_TRANSPORT=file in local dev and e2e, so it is
 * the only part of email that touches the filesystem, and it loads that lazily: a Workers deploy
 * never reaches this path and never bundles it.
 */
export function fileSender(path: string): EmailSender {
  return {
    async send(message) {
      const { appendFile } = await import("node:fs/promises").catch(() => {
        throw new Error("EMAIL_TRANSPORT=file needs a local filesystem; set RESEND_API_KEY in production");
      });
      await appendFile(path, `${JSON.stringify({ at: new Date().toISOString(), ...message })}\n`, "utf8");
    },
  };
}

/**
 * Resend when RESEND_API_KEY is set, a file when EMAIL_TRANSPORT=file. There is no console
 * fallback: a magic link in a log line is a credential in a log line.
 */
export function senderFromEnv(env: NodeJS.ProcessEnv = process.env): EmailSender {
  const apiKey = env.RESEND_API_KEY;
  if (apiKey) return resendSender(apiKey, env.EMAIL_FROM ?? "Prior <sign-in@prior.dev>");
  if (env.EMAIL_TRANSPORT === "file") return fileSender(env.EMAIL_FILE ?? ".emails.jsonl");
  throw new Error(
    "No email transport: set RESEND_API_KEY and EMAIL_FROM, or EMAIL_TRANSPORT=file for local dev",
  );
}

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
