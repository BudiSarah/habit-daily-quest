const fs = require("fs");
const path = require("path");

const hasSmtp = Boolean(process.env.SMTP_HOST && process.env.SMTP_PORT);

async function sendResetEmail(email, resetLink) {
  const from = process.env.EMAIL_FROM || "noreply@example.com";

  if (hasSmtp) {
    // If a real SMTP client is needed, add one here (e.g. nodemailer) and send.
    // For the MVP/test we default to a transport that logs the link.
    // eslint-disable-next-line no-console
    console.log("[mail] SMTP configured but no transport wired yet:", {
      to: email,
      from,
      resetLink,
    });
    return;
  }

  // Dev/test fallback: write the reset link to the console (and a file) so
  // manual testing works without email delivery. Never exposed via the API.
  // eslint-disable-next-line no-console
  console.log(`[mail] DEV reset link for ${email}:`, resetLink);

  try {
    const outDir = path.resolve(__dirname, "..", "..", "logs");
    fs.mkdirSync(outDir, { recursive: true });
    fs.appendFileSync(
      path.join(outDir, "password-reset-links.log"),
      `${new Date().toISOString()} ${email} ${resetLink}\n`,
    );
  } catch {
    // Non-fatal: logging is a convenience, not a requirement.
  }
}

module.exports = { sendResetEmail };