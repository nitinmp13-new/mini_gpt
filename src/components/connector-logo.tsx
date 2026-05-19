import { cn } from "@/lib/utils";

const BRAND_COLORS: Record<string, { bg: string; fg: string; ch: string }> = {
  github: { bg: "bg-zinc-900", fg: "text-white", ch: "GH" },
  slack: { bg: "bg-[#4A154B]", fg: "text-white", ch: "SL" },
  gmail: { bg: "bg-[#EA4335]", fg: "text-white", ch: "GM" },
  gdrive: { bg: "bg-[#1FA463]", fg: "text-white", ch: "GD" },
  teams: { bg: "bg-[#4B53BC]", fg: "text-white", ch: "TM" },
  notion: { bg: "bg-zinc-900", fg: "text-white", ch: "NO" },
  linear: { bg: "bg-[#5E6AD2]", fg: "text-white", ch: "LN" },
  jira: { bg: "bg-[#2684FF]", fg: "text-white", ch: "JR" },
  confluence: { bg: "bg-[#0052CC]", fg: "text-white", ch: "CF" },
};

export function ConnectorLogo({
  brand,
  size = "md",
  className,
}: {
  brand: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const s = BRAND_COLORS[brand] ?? { bg: "bg-muted", fg: "text-foreground", ch: "?" };
  const dims =
    size === "sm" ? "h-7 w-7 text-[10px]" : size === "lg" ? "h-12 w-12 text-base" : "h-9 w-9 text-xs";
  return (
    <div
      className={cn(
        "grid shrink-0 place-items-center rounded-lg font-bold tracking-tight",
        dims,
        s.bg,
        s.fg,
        className
      )}
      aria-hidden
    >
      {s.ch}
    </div>
  );
}
