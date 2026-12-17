import { jsonErr } from "@/lib/api/http";

/** Deposits are approved by super admin only. */
export async function GET() {
  return jsonErr(
    "Deposit approval moved to super admin. Agents no longer review deposits.",
    403,
    "ADMIN_ONLY",
  );
}
