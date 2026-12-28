export function formatInr(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatUsdtAmount(value: number) {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 4,
  }).format(value);
}

export function formatUsdt(value: number) {
  return `${formatUsdtAmount(value)} USDT`;
}

export function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function prettyPhone(phone: string) {
  if (phone.length !== 10) return phone;
  return `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`;
}

export function maskPhone(phone: string) {
  if (phone.length < 4) return phone;
  return `${phone.slice(0, 2)}••••${phone.slice(-2)}`;
}

export async function copyText(value: string) {
  await navigator.clipboard.writeText(value);
}
