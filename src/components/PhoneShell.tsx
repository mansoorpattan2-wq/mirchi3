import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/theme";

/** Constrains content to a mobile-first canvas with theme-aware surfaces. */
export function PhoneShell({ children, className }: { children: ReactNode; className?: string }) {
  const { theme } = useTheme();

  return (
    <div
      className={cn(
        "min-h-screen flex justify-center transition-colors",
        theme === "night"
          ? "bg-[#090f0d]"
          : theme === "sunlight"
            ? "bg-stone-200"
            : "bg-earth-100",
      )}
    >
      <div
        className={cn(
          "w-full max-w-[440px] min-h-screen relative overflow-x-hidden shadow-[0_0_60px_-20px_rgba(0,0,0,0.18)] transition-colors",
          theme === "night"
            ? "bg-[#0f1714] text-stone-100"
            : theme === "sunlight"
              ? "bg-white text-stone-950"
              : "bg-earth-50 text-stone-900",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}
