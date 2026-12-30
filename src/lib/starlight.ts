// Shared constants for the WhatsApp-handled Star Light gift packages and the admin expenses tracker.

export const ADMIN_WHATSAPP_NUMBER = "201070459339";

export type StarlightPackageType = "starlight_gift" | "starlight_premium_gift";

export const STARLIGHT_PACKAGES: Record<
  StarlightPackageType,
  { name: string; nameAr: string; description: string; timeline: string }
> = {
  starlight_gift: {
    name: "Star Light Gift",
    nameAr: "ستار لايت جيفت",
    description: "هدية عضوية ستار لايت الأساسية تُرسل مباشرة لحساب اللاعب.",
    timeline: "8-10 أيام",
  },
  starlight_premium_gift: {
    name: "Star Light Premium Gift",
    nameAr: "ستار لايت بريميوم جيفت",
    description: "هدية عضوية ستار لايت البريميوم بكل المكافآت الإضافية.",
    timeline: "8-10 أيام",
  },
};

export type StarlightStatus =
  "awaiting_payment" | "paid" | "processing" | "delivered" | "cancelled";

export const STARLIGHT_STATUSES: { value: StarlightStatus; label: string; className: string }[] = [
  {
    value: "awaiting_payment",
    label: "لم يتم الدفع",
    className: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35",
  },
  {
    value: "paid",
    label: "تم الدفع",
    className: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35",
  },
  {
    value: "processing",
    label: "جاري التنفيذ",
    className: "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/35",
  },
  {
    value: "delivered",
    label: "تم التسليم",
    className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35",
  },
  {
    value: "cancelled",
    label: "ملغي",
    className: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35",
  },
];

export function getStarlightStatus(value: string) {
  return STARLIGHT_STATUSES.find((s) => s.value === value) ?? STARLIGHT_STATUSES[0]!;
}

export function formatCairoTime(iso: string | Date): string {
  return new Date(iso).toLocaleString("en-GB", {
    timeZone: "Africa/Cairo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

/** WhatsApp message in the admin's fixed template (Order / User ID / Zone ID / Nickname / Amount / Time / Order). */
export function buildStarlightWhatsAppText(order: {
  order_ref: string;
  package_type: StarlightPackageType;
  player_id: string;
  zone_id?: string | null;
  nickname?: string | null;
  quantity: number;
  created_at: string;
  merchant_note?: string | null;
}): string {
  const lines = [
    `Order ${order.order_ref}`,
    `User ID : ${order.player_id}`,
    `Zone ID : ${order.zone_id || "-"}`,
    `Nickname : ${order.nickname || "-"}`,
    `Amount : ${order.quantity}`,
    `Time: ${formatCairoTime(order.created_at)}`,
    `Order : ${STARLIGHT_PACKAGES[order.package_type].name}`,
  ];
  if (order.merchant_note) lines.push(`Note : ${order.merchant_note}`);
  return lines.join("\n");
}

export function buildStarlightWhatsAppUrl(
  order: Parameters<typeof buildStarlightWhatsAppText>[0],
): string {
  return `https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(buildStarlightWhatsAppText(order))}`;
}

export type ExpenseCategory = "salaries" | "ads" | "tools" | "fees" | "rent" | "other";

export const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: "salaries", label: "مرتبات" },
  { value: "ads", label: "إعلانات وتسويق" },
  { value: "tools", label: "أدوات واشتراكات" },
  { value: "fees", label: "رسوم تحويل وعمولات" },
  { value: "rent", label: "إيجار ومرافق" },
  { value: "other", label: "أخرى" },
];

export function getExpenseCategory(value: string) {
  return (
    EXPENSE_CATEGORIES.find((c) => c.value === value) ??
    EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1]!
  );
}

// ---------- Treasury (all amounts in USD) ----------

export type AccountKind = "vodafone_cash" | "instapay" | "binance" | "bank" | "cash" | "other";

export const ACCOUNT_KINDS: { value: AccountKind; label: string }[] = [
  { value: "vodafone_cash", label: "فودافون كاش" },
  { value: "instapay", label: "إنستاباي" },
  { value: "binance", label: "باينانس" },
  { value: "bank", label: "حساب بنكي" },
  { value: "cash", label: "كاش" },
  { value: "other", label: "أخرى" },
];

export function getAccountKindLabel(value: string) {
  return ACCOUNT_KINDS.find((k) => k.value === value)?.label ?? "أخرى";
}

export type TransferKind =
  | "merchant_topup"
  | "fazer_topup"
  | "owner_deposit"
  | "owner_withdrawal"
  | "internal"
  | "other_in"
  | "other_out";

/** direction: +1 money enters the account, -1 leaves it, 0 = moves between two of your accounts. */
export const TRANSFER_KINDS: {
  value: TransferKind;
  label: string;
  direction: 1 | -1 | 0;
  manual: boolean;
}[] = [
  { value: "merchant_topup", label: "شحن رصيد تاجر (وارد)", direction: 1, manual: false },
  { value: "fazer_topup", label: "شحن رصيد فازر (صادر)", direction: -1, manual: true },
  { value: "owner_deposit", label: "إيداع من المالك (وارد)", direction: 1, manual: true },
  { value: "owner_withdrawal", label: "سحب أرباح (صادر)", direction: -1, manual: true },
  { value: "internal", label: "تحويل بين حساباتي", direction: 0, manual: true },
  { value: "other_in", label: "وارد آخر", direction: 1, manual: true },
  { value: "other_out", label: "صادر آخر", direction: -1, manual: true },
];

export function getTransferKind(value: string) {
  return (
    TRANSFER_KINDS.find((k) => k.value === value) ?? TRANSFER_KINDS[TRANSFER_KINDS.length - 1]!
  );
}

export const fmtUsd = (n: number) =>
  `${n < 0 ? "-" : ""}$${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
