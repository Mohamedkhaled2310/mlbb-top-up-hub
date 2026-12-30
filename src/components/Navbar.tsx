import { useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Store, Zap, MessageCircle, Menu, Image as ImageIcon, ChevronLeft, Wallet, User } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import metoPoster from "../assets/meto-poster.webp";
import { ThemeToggle } from "./ThemeToggle";
import { DIGITAL_SERVICES } from "./ServicesHubSection";
import { ServiceBrandIcon } from "./ServiceBrandIcon";
import { useStore } from "../lib/store/useStore";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "./ui/sheet";

export function Navbar() {
  const router = useRouterState();
  const currentPath = router.location.pathname;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [posterOpen, setPosterOpen] = useState(false);
  const merchant = useStore((s) => s.merchant);
  const accessToken = useStore((s) => s.accessToken);
  const customerBalanceEgp = useStore((s) => s.customerBalanceEgp);
  const merchantBalanceUsd =
    merchant && merchant.is_active !== false ? Number(merchant.balance_usd ?? merchant.balance_egp ?? 0) : null;
  const isMerchantActive = merchantBalanceUsd !== null;

  const navLinks = isMerchantActive
    ? [
        { to: "/merchant", label: "بوابة التاجر", icon: Zap },
        { to: "/", label: "متجر الزبائن", icon: Store },
      ]
    : [
        { to: "/", label: "متجر الزبائن", icon: Store },
        { to: "/account", label: "حسابي ورصيدي", icon: User },
        { to: "/merchant", label: "بوابة التاجر", icon: Zap },
      ];

  return (
    <>
      <header className="meto-header sticky top-0 z-40 w-full border-b border-border">
        <div className="mx-auto grid h-16 sm:h-[72px] max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 sm:px-6 lg:px-8">
          {/* Start (right in RTL): menu sidebar trigger + desktop quick links */}
          <div className="flex items-center gap-1.5 justify-self-start">
            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger asChild>
                <button aria-label="القائمة" className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card text-foreground hover:text-primary transition-colors">
                  <Menu className="h-[18px] w-[18px]" />
                </button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[85vw] max-w-sm bg-card border-l border-border text-foreground p-0 flex flex-col">
                <SheetHeader className="p-4 pe-12 border-b border-border text-right shrink-0">
                  <div className="flex items-center gap-3 pe-1">
                    <BrandLogo
                      variant="auto"
                      alt="METO"
                      className="h-10 w-10 rounded-xl ring-1 ring-border"
                    />
                    <div className="text-right">
                      <SheetTitle className="text-foreground font-black text-base">METO <span className="text-primary">STORE</span></SheetTitle>
                    </div>
                  </div>
                </SheetHeader>
                <div className="flex-1 overflow-y-auto p-4 space-y-2 text-right">
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider px-2">أقسام المتجر</p>
                  {navLinks.map((item) => {
                    const Icon = item.icon;
                    const isActive =
                      item.to === "/"
                        ? currentPath === "/" || currentPath.startsWith("/games/")
                        : currentPath === item.to;
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center justify-between p-3 rounded-xl border transition-all ${isActive ? "border-primary/30 bg-secondary text-secondary-foreground" : "border-border bg-card text-foreground hover:bg-muted"}`}
                      >
                        <div className="flex items-center gap-2.5">
                          <div className={`p-1.5 rounded-lg ${isActive ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}><Icon className="h-4 w-4" /></div>
                          <span className="text-sm font-semibold">{item.label}</span>
                        </div>
                        <ChevronLeft className="h-4 w-4 text-muted-foreground" />
                      </Link>
                    );
                  })}
                  <button
                    onClick={() => { setPosterOpen(true); setMobileMenuOpen(false); }}
                    className="w-full flex items-center justify-between p-3 rounded-xl border border-border bg-card text-foreground hover:bg-muted"
                  >
                    <div className="flex items-center gap-2.5"><div className="p-1.5 rounded-lg bg-muted text-muted-foreground"><ImageIcon className="h-4 w-4" /></div><span className="text-sm font-semibold">بوستر الأسعار</span></div>
                    <ChevronLeft className="h-4 w-4 text-muted-foreground" />
                  </button>

                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider px-2 pt-3">
                    الخدمات الرقمية والبطاقات
                  </p>
                  {DIGITAL_SERVICES.map((svc) => {
                    const isActive = currentPath === `/services/${svc.id}`;
                    return (
                      <Link
                        key={svc.id}
                        to="/services/$serviceId"
                        params={{ serviceId: svc.id }}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center justify-between p-2.5 rounded-xl border transition-all ${
                          isActive
                            ? "border-primary/30 bg-secondary text-secondary-foreground"
                            : "border-border bg-card text-foreground hover:bg-muted"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="p-1.5 rounded-lg shrink-0 bg-muted/70 border border-border/60">
                            <ServiceBrandIcon serviceId={svc.id} className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-semibold truncate">{svc.title}</div>
                            <div className="text-[10px] text-muted-foreground truncate">{svc.subtitle}</div>
                          </div>
                        </div>
                        <ChevronLeft className="h-4 w-4 text-muted-foreground shrink-0" />
                      </Link>
                    );
                  })}

                  <div className="pt-2">
                    <a
                      href="https://wa.me/201070459339"
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full flex items-center justify-between p-3 rounded-xl border border-primary/30 bg-primary/10 text-primary"
                    >
                      <div className="flex items-center gap-2.5"><div className="p-1.5 rounded-lg bg-primary/15"><MessageCircle className="h-4 w-4" /></div><span className="text-sm font-semibold">الدعم واتساب</span></div>
                      <ChevronLeft className="h-4 w-4 opacity-60" />
                    </a>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>

          {/* Centre: brand logo only */}
          <Link to={isMerchantActive ? "/merchant" : "/"} aria-label="METO STORE" className="group flex items-center justify-center justify-self-center">
            <BrandLogo
              variant="auto"
              alt="METO STORE"
              className="h-12 w-12 sm:h-14 sm:w-14 rounded-xl ring-1 ring-border shadow-sm transition-transform group-hover:scale-105"
            />
          </Link>

          {/* End (left in RTL): account/wallet + theme + support */}
          <div className="flex items-center gap-1.5 sm:gap-2 justify-self-end">
            {merchantBalanceUsd !== null ? (
              <Link
                to="/merchant"
                title="رصيد محفظة التاجر"
                className="flex h-9 items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 px-2.5 text-xs font-extrabold text-primary font-mono"
              >
                <Wallet className="h-4 w-4" />
                <span dir="ltr">${merchantBalanceUsd.toFixed(2)}</span>
              </Link>
            ) : accessToken ? (
              <Link
                to="/account"
                title="حسابي ورصيدي"
                className="flex h-9 items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 px-2.5 text-xs font-extrabold text-primary font-mono"
              >
                <Wallet className="h-4 w-4 shrink-0" />
                <span>{customerBalanceEgp.toFixed(0)} ج.م</span>
              </Link>
            ) : (
              <Link
                to="/account"
                className="flex h-9 items-center gap-1.5 rounded-xl border border-border bg-card hover:border-primary/40 hover:text-primary px-2.5 text-xs font-bold text-foreground transition-colors"
              >
                <User className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">حسابي</span>
              </Link>
            )}
            <ThemeToggle />
            <a
              href="https://wa.me/201070459339"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="تواصل واتساب"
              className={`${merchantBalanceUsd !== null ? "hidden sm:flex" : "flex"} h-9 items-center justify-center gap-1.5 rounded-xl bg-primary hover:bg-primary/90 px-2.5 text-xs font-bold text-primary-foreground shadow-sm transition-colors`}
            >
              <MessageCircle className="h-4 w-4" />
              <span className="hidden sm:inline" dir="ltr">01070459339</span>
            </a>
          </div>
        </div>
      </header>

      <Dialog open={posterOpen} onOpenChange={setPosterOpen}>
        <DialogContent className="max-w-2xl bg-card border border-border text-foreground p-4 rounded-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader className="mb-2"><DialogTitle className="text-base font-bold text-foreground flex items-center gap-2"><ImageIcon className="h-4 w-4 text-primary"/> بوستر الأسعار</DialogTitle></DialogHeader>
          <div className="rounded-xl overflow-hidden border border-border"><img src={metoPoster} alt="Poster" className="w-full h-auto object-contain"/></div>
        </DialogContent>
      </Dialog>
    </>
  );
}
