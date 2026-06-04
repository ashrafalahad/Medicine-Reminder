import { Link, useLocation } from "@tanstack/react-router";
import { Home, BarChart3, ScanLine, Pill, User } from "lucide-react";

type NavItem = { to: string; label: string; icon: typeof Home };
const items: NavItem[] = [
  { to: "/today", label: "Today", icon: Home },
  { to: "/history", label: "Stats", icon: BarChart3 },
  { to: "/scan", label: "Scan", icon: ScanLine },
  { to: "/meds", label: "Meds", icon: Pill },
  { to: "/profile", label: "You", icon: User },
];

export function BottomNav() {
  const { pathname } = useLocation();
  const activeIdx = items.findIndex(
    (i) => pathname === i.to || (i.to !== "/today" && pathname.startsWith(i.to)),
  );

  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 pb-[env(safe-area-inset-bottom)] pointer-events-none">
      <div className="mx-auto max-w-md px-4 pb-3 pointer-events-auto">
        <ul
          className="relative flex items-stretch justify-around rounded-[2rem] border border-white/40 dark:border-white/10 bg-card/85 backdrop-blur-2xl p-1.5"
          style={{ boxShadow: "var(--shadow-lift)" }}
        >
          {items.map((item, i) => {
            const active = i === activeIdx;
            const { to, label, icon: Icon } = item;
            return (
              <li key={to} className="flex-1 relative">
                <Link
                  to={to as any}
                  className={`relative group flex flex-col items-center justify-center pt-2 pb-1.5 h-14 text-[10px] font-bold transition-colors duration-150 ${
                    active
                      ? "text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {/* Bubble behind both icon and text */}
                  <span
                    aria-hidden
                    className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-14 w-14 rounded-full transition-all duration-300 ease-out z-0 ${
                      active ? "scale-100 opacity-100" : "scale-50 opacity-0"
                    }`}
                    style={{
                      background: "var(--primary)",
                      boxShadow: active ? "var(--shadow-soft)" : "none",
                    }}
                  />
                  <Icon
                    className={`size-5 relative z-10 transition-transform duration-300 ${
                      active
                        ? "scale-110 drop-shadow-sm text-primary-foreground"
                        : "group-active:scale-90"
                    }`}
                    strokeWidth={active ? 2.5 : 2}
                  />
                  <span
                    className={`mt-1 relative z-10 transition-colors tracking-wide ${active ? "text-primary-foreground drop-shadow-sm" : ""}`}
                  >
                    {label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
