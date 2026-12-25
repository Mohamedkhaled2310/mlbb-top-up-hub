import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ClipboardList, Gift, LayoutGrid, Store, Wallet } from "lucide-react";

const SECTIONS = [
  { id: "merchant-packages", label: "الباقات", icon: LayoutGrid },
  { id: "merchant-starlight", label: "ستار لايت", icon: Gift },
  { id: "merchant-orders-board", label: "الطلبات", icon: ClipboardList },
  { id: "merchant-wallet", label: "المحفظة", icon: Wallet },
] as const;

/**
 * Mobile-only bottom navigation for the merchant portal (B2B app feel).
 * Each tab scrolls to its section; the active tab follows the scroll position.
 */
export function MerchantBottomNav({ onNavigate }: { onNavigate?: (sectionId: string) => void } = {}) {
  const [active, setActive] = useState<string>(SECTIONS[0].id);

  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter((el): el is HTMLElement => !!el);
    if (els.length === 0 || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-35% 0px -55% 0px" },
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const goTo = (id: string) => {
    setActive(id);
    onNavigate?.(id);
    setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 40);
  };

  return (
    <nav
      aria-label="تنقل بوابة التاجر"
      className="meto-header md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5">
        {SECTIONS.map(({ id, label, icon: Icon }) => {
          const isActive = active === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => goTo(id)}
              aria-current={isActive ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-bold transition-colors ${
                isActive ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <span className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${isActive ? "bg-secondary" : ""}`}>
                <Icon className="h-[18px] w-[18px]" />
              </span>
              {label}
            </button>
          );
        })}
        <Link to="/" className="flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-bold text-muted-foreground">
          <span className="flex h-7 w-11 items-center justify-center rounded-full">
            <Store className="h-[18px] w-[18px]" />
          </span>
          المتجر
        </Link>
      </div>
    </nav>
  );
}
