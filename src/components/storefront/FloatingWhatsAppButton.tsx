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
      className={`group fixed right-4 z-40 inline-flex items-center gap-2.5 rounded-2xl border border-emerald-400/35 bg-gradient-to-br from-[#25D366] to-[#128C7E] text-white shadow-[0_12px_30px_-8px_rgba(18,140,126,0.65)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_16px_34px_-8px_rgba(37,211,102,0.7)] active:scale-95 p-3 sm:px-4 sm:py-2.5 ${
        liftForCart ? "bottom-20 sm:bottom-24" : "bottom-5"
      }`}
    >
      <span className="relative flex h-5 w-5 sm:h-5 sm:w-5 items-center justify-center shrink-0">
        <span
          aria-hidden
          className="animate-meto-pulse-ring absolute -inset-1.5 rounded-full bg-white/35"
        />
        {/* Crisp official-style WhatsApp vector mark */}
        <svg
          viewBox="0 0 32 32"
          fill="currentColor"
          aria-hidden="true"
          className="relative h-5 w-5 drop-shadow-sm transition-transform duration-300 group-hover:scale-110"
        >
          <path d="M16.004 2.667C8.64 2.667 2.667 8.64 2.667 16c0 2.353.615 4.651 1.783 6.676L2.56 29.44l6.942-1.82A13.28 13.28 0 0 0 16.004 29.333C23.367 29.333 29.333 23.36 29.333 16c0-7.36-5.966-13.333-13.329-13.333Zm0 24.416a11.03 11.03 0 0 1-5.635-1.545l-.404-.24-4.12 1.08 1.1-4.017-.263-.418a11.045 11.045 0 0 1-1.693-5.943c0-6.112 4.974-11.084 11.087-11.084 2.961 0 5.744 1.154 7.837 3.249a11.01 11.01 0 0 1 3.244 7.835c0 6.112-4.976 11.083-11.153 11.083Zm6.08-8.303c-.333-.167-1.972-.973-2.277-1.084-.306-.111-.528-.167-.75.167-.222.333-.861 1.084-1.055 1.306-.195.222-.389.25-.722.083-.333-.167-1.407-.519-2.68-1.653-.99-.883-1.659-1.973-1.853-2.306-.194-.333-.021-.514.146-.68.15-.149.333-.389.5-.583.167-.194.222-.333.333-.556.111-.222.056-.417-.028-.583-.083-.167-.75-1.806-1.028-2.473-.271-.65-.546-.562-.75-.572-.194-.01-.417-.012-.639-.012-.222 0-.583.083-.889.417-.306.333-1.167 1.139-1.167 2.778s1.194 3.223 1.361 3.445c.167.222 2.35 3.588 5.694 5.031.795.344 1.416.549 1.9.702.799.254 1.525.218 2.1.132.641-.096 1.972-.806 2.25-1.584.278-.778.278-1.445.194-1.584-.083-.139-.306-.222-.639-.389Z" />
        </svg>
      </span>
      <span className="hidden sm:flex flex-col leading-tight text-right">
        <span className="text-xs font-extrabold tracking-tight">دعم واتساب</span>
        <span className="text-[10px] text-white/85 font-medium">متاح الآن 24/7</span>
      </span>
    </a>
  );
}
