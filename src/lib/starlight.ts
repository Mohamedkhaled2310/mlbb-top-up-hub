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
    className: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  { value: "paid", label: "تم الدفع", className: "bg-sky-500/15 text-sky-300 border-sky-500/30" },
  {
    value: "processing",
    label: "جاري التنفيذ",
    className: "bg-purple-500/15 text-purple-300 border-purple-500/30",
  },
  {
    value: "delivered",
    label: "تم التسليم",
    className: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  {
    value: "cancelled",
    label: "ملغي",
    className: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  },
];

export function getStarlightStatus(value: string) {
  return STARLIGHT_STATUSES.find((s) => s.value === value) ?? STARLIGHT_STATUSES[0]!;
}

export function buildStarlightWhatsAppUrl(order: {
  order_ref: string;
  package_type: StarlightPackageType;
  player_id: string;
  zone_id?: string | null;
  quantity: number;
  merchant_note?: string | null;
  merchantEmail?: string | null;
}): string {
  const pkg = STARLIGHT_PACKAGES[order.package_type];
  const lines = [
    `طلب جديد: ${pkg.name} ⭐`,
    `رقم الطلب: ${order.order_ref}`,
    `ID اللاعب: ${order.player_id}${order.zone_id ? ` (${order.zone_id})` : ""}`,
    `الكمية: ${order.quantity}`,
  ];
  if (order.merchantEmail) lines.push(`التاجر: ${order.merchantEmail}`);
  if (order.merchant_note) lines.push(`ملاحظات: ${order.merchant_note}`);
  return `https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export type ExpenseCategory =
  "fazer_topup" | "starlight" | "salaries" | "ads" | "tools" | "fees" | "rent" | "other";

export const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: "fazer_topup", label: "شحن رصيد فازر" },
  { value: "starlight", label: "تكلفة ستار لايت" },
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
