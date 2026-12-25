import { MessageCircle } from "lucide-react";

interface FloatingWhatsAppButtonProps {
  liftForCart?: boolean;
}

export function FloatingWhatsAppButton({ liftForCart = false }: FloatingWhatsAppButtonProps) {
  return (
    <a
      href="https://wa.me/201070459339"
      target="_blank"
      rel="noreferrer"
      aria-label="تواصل مع دعم METO STORE عبر واتساب"
      className={`group fixed right-4 z-40 inline-flex items-center gap-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white shadow-xl shadow-emerald-600/30 transition-all duration-300 hover:-translate-y-0.5 active:scale-95 px-3.5 py-2.5 sm:px-4 ${
        liftForCart ? "bottom-20 sm:bottom-24" : "bottom-5"
      }`}
    >
      <span className="relative flex h-5 w-5 items-center justify-center">
        <span
          aria-hidden
          className="animate-meto-pulse-ring absolute inset-0 rounded-full bg-emerald-300/60"
        />
        <MessageCircle className="relative h-5 w-5 fill-current" />
      </span>
      <span className="hidden sm:inline text-xs font-extrabold tracking-tight">دعم واتساب مباشر</span>
      <span className="h-2 w-2 rounded-full bg-lime-300 shadow-[0_0_8px_rgba(190,242,100,0.9)]" />
    </a>
  );
}
