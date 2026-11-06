import { Webhook } from "standardwebhooks";
import { Resend } from "resend";

const resend = new Resend(Deno.env.get("RESEND_API_KEY")!);

const hookSecret = Deno.env
  .get("SEND_EMAIL_HOOK_SECRET")!
  .replace("v1,whsec_", "");

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const payload = await req.text();
  const headers = Object.fromEntries(req.headers);

  try {
    const webhook = new Webhook(hookSecret);

    const { user, email_data } = webhook.verify(payload, headers) as {
      user: { email: string };
      email_data: {
        token: string;
        email_action_type: string;
      };
    };

    const { error } = await resend.emails.send({
      from: "UtilMOS <onboarding@resend.dev>",
      to: [user.email],
      subject: "Your UtilMOS verification code",
      text: `Your UtilMOS verification code is: ${email_data.token}\n\nEnter this code on the UtilMOS verification page to verify your account.`,
    });

    if (error) {
      console.error("Resend error:", error);
      return Response.json({ error: "Email delivery failed" }, { status: 500 });
    }

    return Response.json({});
  } catch (error) {
    console.error("Email hook error:", error);
    return Response.json({ error: "Invalid email hook request" }, { status: 401 });
  }
});