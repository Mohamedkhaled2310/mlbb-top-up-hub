import { Link } from "@tanstack/react-router";
import { Check, CheckCircle2, Info, KeyRound, Lock, ShieldCheck, Sparkles, Zap } from "lucide-react";
import type { GameItem } from "../../lib/games";
import { DIGITAL_SERVICES, type DigitalServiceMeta } from "../ServicesHubSection";

export function QuickGameSwitcher({
  games,
  activeGameId,
}: {
  games: GameItem[];
  activeGameId: string;
}) {
  return (
    <div className="meto-scroll-fade flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
      {games.map((g) => {
        const isActive = g.id === activeGameId;
        return (
          <Link
            key={g.id}
            to="/games/$gameId"
            params={{ gameId: g.id }}
            className={`group flex shrink-0 items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-all ${
              isActive
                ? "border-primary bg-primary/10 text-primary shadow-sm"
                : "border-border bg-card text-muted-foreground hover:text-foreground hover:border-primary/40"
            }`}
          >
            <img
              src={g.coverImage}
              alt=""
              className="h-6 w-6 rounded-lg object-cover object-top shrink-0 border border-border/80"
            />
            <span className="whitespace-nowrap">{g.bannerTitle}</span>
            {isActive && <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />}
          </Link>
        );
      })}
    </div>
  );
}

export function GameStepProgress({
  hasCartItems,
  hasPlayerVerified,
  hasPlayerId,
}: {
  hasCartItems: boolean;
  hasPlayerVerified: boolean;
  hasPlayerId: boolean;
}) {
  const steps = [
    {
      num: 1,
      label: "تفاصيل الحساب والتحقق",
      done: hasPlayerVerified,
      active: !hasPlayerVerified,
      partial: hasPlayerId && !hasPlayerVerified,
    },
    {
      num: 2,
      label: "اختر الباقة المناسبة",
      done: hasCartItems,
      active: hasPlayerVerified && !hasCartItems,
      partial: false,
    },
    {
      num: 3,
      label: "تأكيد وإتمام الشحن",
      done: false,
      active: hasCartItems && hasPlayerVerified,
      partial: false,
    },
  ];

  return (
    <div className="rounded-2xl border border-border bg-card/90 p-3 sm:p-4 shadow-sm">
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {steps.map((s) => (
          <div
            key={s.num}
            className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 transition-all ${
              s.done
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : s.active
                  ? "border-primary/45 bg-primary/10 text-primary"
                  : "border-border/70 bg-muted/40 text-muted-foreground"
            }`}
          >
            <span
              className={`h-6 w-6 shrink-0 rounded-full flex items-center justify-center text-[11px] font-black ${
                s.done
                  ? "bg-emerald-500 text-white"
                  : s.active
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground"
              }`}
            >
              {s.done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : s.num}
            </span>
            <div className="min-w-0">
              <div className="text-[11px] sm:text-xs font-extrabold truncate">{s.label}</div>
              <div className="text-[9px] sm:text-[10px] opacity-80 hidden sm:block truncate">
                {s.done ? "تم بنجاح" : s.active ? "الخطوة الحالية" : s.partial ? "جاري الإدخال" : "الخطوة القادمة"}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const GAME_TIPS: Record<string, { title: string; points: string[] }> = {
  mlbb: {
    title: "نصائح مهمة لشحن Mobile Legends",
    points: [
      "تأكد من إدخال User ID ورقم السيرفر (Zone ID) الموجود بين القوسين داخل بروفايل اللعبة.",
      "بطاقة Weekly Pass تمنحك جواهر يومية ومكافآت Starlight ويمكن تكديسها حسب قواعد اللعبة.",
      "النظام يتحقق تلقائياً من اسم حسابك ومنطقته لتفادي اختيار سيرفر غير متوافق.",
    ],
  },
  pubg: {
    title: "نصائح مهمة لشحن PUBG Mobile UC",
    points: [
      "انسخ الـ Character ID الرقمي مباشرة من صفحة البروفايل أعلى يسار اللعبة.",
      "الشدات تصل رسمياً وفورياً لحسابك دون الحاجة لأي بيانات دخول أو باسورد.",
      "يدعم الشحن السيرفر العالمي (Global) والنسخ الإقليمية المتاحة في القائمة.",
    ],
  },
  freefire: {
    title: "نصائح مهمة لشحن Free Fire",
    points: [
      "اختر منطقة حسابك (حسابات مصر والوطن العربي تعمل على سيرفر MENA).",
      "الجواهر والعضويات تُضاف مباشرة بالـ Player ID خلال ثوانٍ بعد التأكيد.",
      "تأكد من ظهور اسم اللاعب الصحيح بعد إدخال المعرف لضمان الشحن للحساب المقصود.",
    ],
  },
  hok: {
    title: "نصائح مهمة لشحن Honor of Kings",
    points: [
      "أدخل الـ Player ID الموجود في صفحة ملفك الشخصي داخل اللعبة بدقة.",
      "جميع باقات التوكنز (Tokens) رسمية 100% وتدعم عروض الشحن داخل اللعبة.",
      "في حال واجهت أي استفسار فريق الدعم متاح معك فوراً على واتساب.",
    ],
  },
};

export function GameTipsSection({ gameId }: { gameId: string }) {
  const tips = GAME_TIPS[gameId] || {
    title: "إرشادات الشحن الآمن والفوري",
    points: [
      "أدخل معرف اللاعب بدقة وتأكد من اختيار السيرفر الصحيح.",
      "جميع الباقات رسمية 100% ولا نطلب كلمة سر الحساب إطلاقاً.",
      "الشحن يتم آلياً خلال ثوانٍ بعد تأكيد الطلب.",
    ],
  };

  return (
    <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
      <div className="md:col-span-2 rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-xl bg-primary/15 border border-primary/25 flex items-center justify-center text-primary">
            <Info className="h-4 w-4" />
          </div>
          <h3 className="text-sm sm:text-base font-black text-foreground">{tips.title}</h3>
        </div>
        <ul className="space-y-2">
          {tips.points.map((pt) => (
            <li key={pt} className="flex items-start gap-2 text-xs text-muted-foreground leading-relaxed">
              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
              <span>{pt}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 via-card to-card p-4 sm:p-5 flex flex-col justify-between gap-3">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" /> ضمان METO STORE
          </div>
          <h3 className="text-sm sm:text-base font-black text-foreground">شحن رسمي ومضمون 100%</h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            شحن مباشر عبر مزودين معتمدين بدون أي خطر على الحساب، مع متابعة فورية لكل طلب حتى وصوله.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-bold text-foreground">
          <span className="inline-flex items-center gap-1">
            <Zap className="h-3.5 w-3.5 text-amber-500" /> تسليم فوري
          </span>
          <span className="inline-flex items-center gap-1">
            <Lock className="h-3.5 w-3.5 text-emerald-500" /> بدون باسورد
          </span>
        </div>
      </div>
    </section>
  );
}

export function QuickServiceSwitcher({ activeServiceId }: { activeServiceId: DigitalServiceMeta["id"] }) {
  return (
    <div className="meto-scroll-fade flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
      {DIGITAL_SERVICES.map((svc) => {
        const Icon = svc.icon;
        const isActive = svc.id === activeServiceId;
        return (
          <Link
            key={svc.id}
            to="/services/$serviceId"
            params={{ serviceId: svc.id }}
            className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all ${
              isActive
                ? "border-primary bg-primary/10 text-primary shadow-sm"
                : "border-border bg-card text-muted-foreground hover:text-foreground hover:border-primary/40"
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span className="whitespace-nowrap">{svc.title}</span>
          </Link>
        );
      })}
    </div>
  );
}

const SERVICE_GUIDES: Record<DigitalServiceMeta["id"], { title: string; items: string[] }> = {
  telegram: {
    title: "كيف يعمل شحن نجوم وبريميوم تليجرام؟",
    items: [
      "أدخل اليوزرنيم (Username) الخاص بك فقط بدون علامة @ ولا نطلب أي كلمة سر أو كود تحقق.",
      "نجوم Telegram Stars واشتراكات Premium تصل رسمياً خلال لحظات عبر Fragment / القنوات الرسمية.",
      "تأكد من أن الحساب يملك يوزرنيم عام نشط قبل إتمام الطلب.",
    ],
  },
  "gift-cards": {
    title: "إرشادات بطاقات الهدايا (Gift Cards)",
    items: [
      "تأكد من مطابقة دولة/منطقة البطاقة مع منطقة حسابك (PSN، Xbox، Apple، Google Play).",
      "الأكواد رقمية وأصلية 100% وتظهر لك فور إتمام الطلب مع زر نسخ سريع.",
      "احفظ الكود في مكان آمن بمجرد ظهوره ولا تشاركه مع أي طرف آخر.",
    ],
  },
  "game-keys": {
    title: "طريقة تفعيل مفاتيح الألعاب (Game Keys)",
    items: [
      "قبل الشراء تحقق من منطقة التفعيل (Global أو منطقة محددة) والمنصة (Steam / Xbox / PC).",
      "لتفعيل كود Steam: افتح Steam ← قائمة Games ← Activate a Product on Steam ← الصق الكود.",
      "جميع المفاتيح أصلية ومضمونة 100% وتسليمها فوري.",
    ],
  },
  "steam-topup": {
    title: "ملاحظات شحن محفظة ستيم المباشر",
    items: [
      "اكتب Steam Login (اسم تسجيل الدخول وليس الاسم الظاهر في البروفايل).",
      "استخدم زر «فحص الحساب» للتأكد أن حسابك يقبل الشحن المباشر قبل الدفع.",
      "الرصيد يُضاف مباشرة لمحفظة ستيم بعملة حسابك خلال ثوانٍ.",
    ],
  },
  "steam-gifts": {
    title: "كيف تستلم هدية لعبة ستيم (Steam Gift)؟",
    items: [
      "أحضر رابط الصداقة/الدعوة الخاص بحسابك على Steam واختر نفس منطقة المتجر الخاصة بحسابك.",
      "بمجرد قبول طلب الصداقة الآلي، يتم إرسال اللعبة كهدية مباشرة إلى مكتبتك.",
      "اختر النسخة المطلوبة (Standard / Deluxe / Ultimate) من الكتالوج الضخم.",
    ],
  },
  manual: {
    title: "عن الخدمات الخاصة واليدوية",
    items: [
      "خدمات واشتراكات مخصصة يتم تنفيذها مباشرة بواسطة فريق متخصص.",
      "أدخل البيانات المطلوبة بدقة لسرعة التنفيذ ومتابعة حالة الطلب.",
      "يمكنك التواصل معنا على واتساب لأي استفسار أو خدمة خاصة غير مدرجة.",
    ],
  },
};

export function ServiceGuideCards({ serviceId }: { serviceId: DigitalServiceMeta["id"] }) {
  const guide = SERVICE_GUIDES[serviceId];
  if (!guide) return null;

  return (
    <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-2">
      <div className="md:col-span-2 rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-xl bg-primary/15 border border-primary/25 flex items-center justify-center text-primary">
            <KeyRound className="h-4 w-4" />
          </div>
          <h3 className="text-sm sm:text-base font-black text-foreground">{guide.title}</h3>
        </div>
        <ul className="space-y-2">
          {guide.items.map((item) => (
            <li key={item} className="flex items-start gap-2 text-xs text-muted-foreground leading-relaxed">
              <Sparkles className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/10 via-card to-card p-4 sm:p-5 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-0.5 text-[10px] font-extrabold text-primary">
            <ShieldCheck className="h-3.5 w-3.5" /> تنفيذ موثوق
          </span>
          <h3 className="text-sm sm:text-base font-black text-foreground">محتاج مساعدة في اختيار الباقة؟</h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            فريق خدمة عملاء METO STORE موجود معاك على واتساب 24/7 للرد الفوري وتنفيذ طلبك.
          </p>
        </div>
        <a
          href="https://wa.me/201070459339"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-white transition-colors"
        >
          تواصل عبر واتساب
        </a>
      </div>
    </section>
  );
}
