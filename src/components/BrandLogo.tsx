import metoLogoLight from "../assets/meto-logo-light.webp";
import metoLogoDark from "../assets/meto-logo-dark.webp";
import metoLogoDarkTransparent from "../assets/meto-logo-dark-transparent.webp";

interface BrandLogoProps {
  /**
   * "auto": shows light logo in light mode and dark logo in dark mode via CSS (zero flash).
   * "light": always shows the navy/cyan logo on white.
   * "dark": always shows the white/cyan logo on black.
   * "hero": transparent white/cyan logo for dark navy/cyan gradients.
   */
  variant?: "auto" | "light" | "dark" | "hero";
  alt?: string;
  className?: string;
}

export function BrandLogo({ variant = "auto", alt = "METO STORE", className = "" }: BrandLogoProps) {
  if (variant === "hero") {
    return (
      <img
        src={metoLogoDarkTransparent}
        alt={alt}
        className={`object-contain ${className}`.trim()}
      />
    );
  }

  if (variant === "light") {
    return (
      <img
        src={metoLogoLight}
        alt={alt}
        className={`object-contain bg-white ${className}`.trim()}
      />
    );
  }

  if (variant === "dark") {
    return (
      <img
        src={metoLogoDark}
        alt={alt}
        className={`object-contain bg-black ${className}`.trim()}
      />
    );
  }

  return (
    <>
      <img
        src={metoLogoLight}
        alt={alt}
        className={`block dark:hidden object-contain bg-white ${className}`.trim()}
      />
      <img
        src={metoLogoDark}
        alt={alt}
        className={`hidden dark:block object-contain bg-black ${className}`.trim()}
      />
    </>
  );
}
