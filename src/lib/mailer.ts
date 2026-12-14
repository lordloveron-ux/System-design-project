import nodemailer from "nodemailer";

async function deliverEmail(
  toEmail: string,
  subject: string,
  html: string
): Promise<boolean> {
  const fromEmail =
    process.env.EMAIL_FROM ||
    (process.env.SMTP_USER
      ? `LEAP Office <${process.env.SMTP_USER}>`
      : "LEAP Office <noreply@limkokwing.edu.sl>");

  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  const smtpHost = process.env.SMTP_HOST || (smtpUser ? "smtp.gmail.com" : "");
  const smtpPort = Number(process.env.SMTP_PORT || 465);

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: { user: smtpUser, pass: smtpPass },
      });

      await transporter.sendMail({ from: fromEmail, to: toEmail, subject, html });
      return true;
    } catch (err) {
      console.error("Failed sending email via SMTP:", err);
    }
  }

  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ from: fromEmail, to: [toEmail], subject, html }),
      });

      if (res.ok) return true;
      console.error("Failed sending email via Resend:", await res.text());
    } catch (err) {
      console.error("Failed sending email via Resend:", err);
    }
  }

  return false;
}

export async function sendPasswordResetEmail(
  toEmail: string,
  resetUrl: string
): Promise<{ sent: boolean; previewUrl?: string }> {
  const subject = "Reset your LEAP Internship Portal password";
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #0f172a;">
      <h2 style="margin-bottom: 8px;">LEAP Internship Portal — Password Reset</h2>
      <p style="font-size: 14px; line-height: 1.5; color: #334155;">
        We received a request to reset your password for the Digital LEAP Internship Management System.
      </p>
      <p style="margin: 20px 0;">
        <a href="${resetUrl}" style="display: inline-block; padding: 10px 18px; background: #4f46e5; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 14px;">
          Reset Password
        </a>
      </p>
      <p style="font-size: 12px; color: #64748b;">
        This link expires in 30 minutes. If you did not request a password reset, you can safely ignore this email.
      </p>
    </div>
  `;

  const sent = await deliverEmail(toEmail, subject, html);
  if (sent) return { sent: true };

  console.info(`[LEAP Password Reset] ${toEmail} -> ${resetUrl}`);
  return {
    sent: false,
    previewUrl: process.env.NODE_ENV !== "production" ? resetUrl : undefined,
  };
}

export async function sendWorkflowEmail(
  toEmail: string,
  subject: string,
  heading: string,
  message: string
): Promise<boolean> {
  const portalUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3050";
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #0f172a;">
      <h2 style="margin-bottom: 8px;">${heading}</h2>
      <p style="font-size: 14px; line-height: 1.6; color: #334155;">${message}</p>
      <p style="margin: 20px 0;">
        <a href="${portalUrl}" style="display: inline-block; padding: 10px 18px; background: #0f172a; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 13px;">
          Open LEAP Portal
        </a>
      </p>
      <p style="font-size: 11px; color: #64748b;">
        Limkokwing University · Digital LEAP Internship Management System
      </p>
    </div>
  `;
  return deliverEmail(toEmail, subject, html);
}
