import "server-only";

export type OtpProviderId =
  | "demo"
  | "console"
  | "renflair"
  | "meta_whatsapp"
  | "msg91_sms"
  | "appwrite"
  | "appwrite_email";

export function getOtpProvider(): OtpProviderId {
  const raw = (process.env.OTP_PROVIDER || "demo").trim().toLowerCase();
  if (
    raw === "demo" ||
    raw === "console" ||
    raw === "renflair" ||
    raw === "meta_whatsapp" ||
    raw === "msg91_sms" ||
    raw === "appwrite" ||
    raw === "appwrite_email"
  ) {
    return raw;
  }
  return "demo";
}

export function isAppwriteOtpProvider(id = getOtpProvider()) {
  return id === "appwrite" || id === "appwrite_email";
}

/**
 * Deliver OTP. Real providers need env credentials (see OTP.md).
 * Returns channel label for UI copy.
 */
export async function deliverOtp(input: {
  phone: string; // 10-digit India
  code: string;
  purpose: string;
}): Promise<{ channel: string }> {
  const provider = getOtpProvider();
  const e164 = `91${input.phone}`;

  switch (provider) {
    case "demo":
      return { channel: "demo" };

    case "console":
      console.info(`[otp] ${input.purpose} → +${e164} code=${input.code}`);
      return { channel: "console" };

    case "renflair": {
      // Same gateway DoingPay uses (Uniboux / Renflair WhatsApp OTP)
      const apiKey = process.env.RENFLAIR_API_KEY?.trim();
      const country = process.env.RENFLAIR_COUNTRY || "91";
      if (!apiKey) throw new Error("RENFLAIR_API_KEY required");
      const url = new URL("https://whatsapp.renflair.in/V1.php");
      url.searchParams.set("API", apiKey);
      url.searchParams.set("PHONE", input.phone);
      url.searchParams.set("OTP", input.code);
      url.searchParams.set("COUNTRY", country);
      const res = await fetch(url.toString(), { method: "GET" });
      const raw = await res.text();
      let data: { status?: string; message?: string } = {};
      try {
        data = JSON.parse(raw) as { status?: string; message?: string };
      } catch {
        console.error("[otp/renflair] bad JSON", raw.slice(0, 200));
        throw new Error("WhatsApp OTP provider failed");
      }
      if (String(data.status || "").toUpperCase() === "FAILED") {
        console.error("[otp/renflair]", data.message);
        throw new Error(data.message || "WhatsApp OTP send failed");
      }
      return { channel: "whatsapp" };
    }

    case "msg91_sms": {
      const authKey = process.env.MSG91_AUTH_KEY?.trim();
      const templateId = process.env.MSG91_OTP_TEMPLATE_ID?.trim();
      if (!authKey || !templateId) {
        throw new Error("MSG91_AUTH_KEY + MSG91_OTP_TEMPLATE_ID required");
      }
      // MSG91 SendOTP — https://docs.msg91.com/
      const url = new URL("https://control.msg91.com/api/v5/otp");
      url.searchParams.set("template_id", templateId);
      url.searchParams.set("mobile", e164);
      url.searchParams.set("otp", input.code);
      const res = await fetch(url, {
        method: "POST",
        headers: {
          authkey: authKey,
          "Content-Type": "application/json",
        },
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        console.error("[otp/msg91]", res.status, text);
        throw new Error("SMS OTP provider failed");
      }
      return { channel: "sms" };
    }

    case "meta_whatsapp": {
      const token = process.env.META_WA_ACCESS_TOKEN?.trim();
      const phoneNumberId = process.env.META_WA_PHONE_NUMBER_ID?.trim();
      const template = process.env.META_WA_OTP_TEMPLATE || "otp_login";
      const lang = process.env.META_WA_OTP_LANG || "en";
      if (!token || !phoneNumberId) {
        throw new Error("META_WA_ACCESS_TOKEN + META_WA_PHONE_NUMBER_ID required");
      }
      // Cloud API authentication template — body + button copy code
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: e164,
            type: "template",
            template: {
              name: template,
              language: { code: lang },
              components: [
                {
                  type: "body",
                  parameters: [{ type: "text", text: input.code }],
                },
                {
                  type: "button",
                  sub_type: "url",
                  index: "0",
                  parameters: [{ type: "text", text: input.code }],
                },
              ],
            },
          }),
        },
      );
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        console.error("[otp/meta]", res.status, text);
        throw new Error("WhatsApp OTP provider failed");
      }
      return { channel: "whatsapp" };
    }

    default:
      return { channel: "demo" };
  }
}
