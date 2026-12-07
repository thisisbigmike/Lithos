"use client";

import Link from "next/link";
import { SAMPLE_HREF } from "@/lib/brand";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { Suspense, useEffect, useRef, useState, useSyncExternalStore, type ComponentProps } from "react";
import { AccountButton } from "./account-button";
import { Icon } from "./icon";
import { LithosMark } from "./lithos-mark";

const NAV = [
  { href: SAMPLE_HREF, label: "Sample report" },
  { href: "/#how", label: "How it works" },
  { href: "/#takeover", label: "Takeover kit" },
  { href: "/pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
];

// Bar links: plain text; the hovered one gets a soft pill and a lime streak under it.
const LINK =
  "relative isolate inline-flex h-9 items-center rounded-full px-4 whitespace-nowrap text-muted no-underline [font:var(--text-label)] tracking-[0.02em] transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] aria-[current=page]:text-ink aria-[current=page]:font-semibold";

// Phone-menu links: the current page is filled with the brand color.
const PILL =
  "inline-flex h-9 items-center rounded-full px-4 whitespace-nowrap text-muted no-underline [font:var(--text-label)] tracking-[0.02em] hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)] hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] aria-[current=page]:bg-[var(--brand)] aria-[current=page]:text-[var(--on-brand)]";

// Three bars that fold into an X while the menu is open.
function MenuIcon({ open }: { open: boolean }) {
  const bar = "absolute left-0 h-0.5 w-5 rounded-full bg-current transition-transform duration-300 ease-out motion-reduce:transition-none";
  return (
    <span aria-hidden className="relative block h-4 w-5">
      <span className={`${bar} top-0 ${open ? "translate-y-[7px] rotate-45" : ""}`} />
      <span className={`${bar} top-[7px] transition-opacity ${open ? "opacity-0" : ""}`} />
      <span className={`${bar} top-[14px] ${open ? "-translate-y-[7px] -rotate-45" : ""}`} />
    </span>
  );
}

// The current page comes from the URL, which is only known at request time, so
// that part streams in behind Suspense; until then the links render unmarked.
function CurrentLink({ href, ...props }: ComponentProps<typeof Link> & { href: string }) {
  const pathname = usePathname();
  return <Link href={href} aria-current={!href.includes("#") && pathname === href ? "page" : undefined} {...props} />;
}

function NavLink(props: ComponentProps<typeof Link> & { href: string }) {
  return (
    <Suspense fallback={<Link {...props} />}>
      <CurrentLink {...props} />
    </Suspense>
  );
}

// The theme lives on <html data-theme>, set before paint by the script in layout.tsx,
// so the toggle reads the DOM instead of keeping its own state.
function toggleTheme() {
  const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem("ck-theme", next);
  } catch {
    // Storage can be blocked; the theme still applies for this visit.
  }
}

// The bar floats as a glass pill once the page scrolls; on the landing page it waits
// until it has cleared the hero ([data-hero]) and sits transparent over it until then.
// The page's <main> is watched too, so a route change re-checks without a scroll.
const NAV_HEIGHT = 68;
function isFloating(): boolean {
  const hero = document.querySelector("[data-hero]");
  return hero ? hero.getBoundingClientRect().bottom <= NAV_HEIGHT : window.scrollY > 8;
}
function watchFloating(onChange: () => void) {
  window.addEventListener("scroll", onChange, { passive: true });
  window.addEventListener("resize", onChange);
  const observer = new MutationObserver(onChange);
  const main = document.querySelector("main");
  if (main) observer.observe(main, { childList: true });
  return () => {
    window.removeEventListener("scroll", onChange);
    window.removeEventListener("resize", onChange);
    observer.disconnect();
  };
}

export function SiteHeader() {
  const [menu, setMenu] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const floating = useSyncExternalStore(watchFloating, isFloating, () => false);
  const themeLabel = "Switch between light and dark theme";
  const panel = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  // While the menu is open: Esc closes it, the page behind can't scroll, and
  // focus moves into the panel. Closing hands focus back to the menu button.
  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    panel.current?.querySelector<HTMLElement>("a")?.focus();
    const button = toggle.current;
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
      button?.focus({ preventScroll: true });
    };
  }, [menu]);

  return (
    <header className="sticky top-0 z-30 px-[clamp(12px,3vw,32px)] pt-3">
      <div
        data-float={floating || undefined}
        className="ck-nav mx-auto flex h-14 max-w-[1400px] items-center gap-2 rounded-full border border-transparent pr-1 pl-2 text-ink transition-[max-width,background-color,border-color,box-shadow] duration-500 ease-out motion-reduce:transition-none sm:gap-4 sm:pr-2 data-[float]:max-w-[1100px] data-[float]:border-line data-[float]:bg-raised/80 data-[float]:shadow-[0_8px_32px_rgba(0,0,0,0.18)] data-[float]:backdrop-blur-md"
      >
        <Link href="/" className="group flex items-center gap-2 rounded-full pr-2 no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]">
          <LithosMark size={34} />
          <span className="su-wordmark su-wordmark-md whitespace-nowrap">Lithos</span>
        </Link>
        <nav aria-label="Main" className="hidden flex-1 items-center justify-center gap-0.5 lg:flex" onMouseLeave={() => setHovered(null)}>
          {NAV.map((n) => (
            <NavLink key={n.href} href={n.href} className={LINK} onMouseEnter={() => setHovered(n.href)} onFocus={() => setHovered(n.href)} onBlur={() => setHovered(null)}>
              {hovered === n.href && (
                <motion.span
                  layoutId="nav-hover"
                  aria-hidden
                  className="absolute inset-0 -z-10 rounded-full bg-[color-mix(in_srgb,var(--ink)_9%,transparent)]"
                  transition={{ type: "spring", stiffness: 500, damping: 38 }}
                >
                  <span className="absolute -bottom-px left-1/2 h-0.5 w-5 -translate-x-1/2 rounded-full bg-[var(--brand)] shadow-[0_0_8px_var(--brand)]" />
                </motion.span>
              )}
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex-1 lg:hidden" />
        <AccountButton />
        <button type="button" className="su-iconbtn su-btn-ghost su-iconbtn-md rounded-full" aria-label={themeLabel} title={themeLabel} onClick={toggleTheme}>
          <span className="hidden dark:inline-flex">
            <Icon name="sun" />
          </span>
          <span className="inline-flex dark:hidden">
            <Icon name="moon" />
          </span>
        </button>
        <button
          ref={toggle}
          type="button"
          className="su-iconbtn su-btn-ghost su-iconbtn-lg rounded-full lg:hidden"
          aria-label={menu ? "Close menu" : "Menu"}
          aria-expanded={menu}
          aria-controls="site-menu"
          onClick={() => setMenu(!menu)}
        >
          <MenuIcon open={menu} />
        </button>
      </div>
      {/* Phone menu: a panel that slides in from the right over a dimmed page.
          It stays mounted so it can animate out; `inert` hides it while closed. */}
      <div className="lg:hidden" inert={!menu}>
        <div
          aria-hidden
          onClick={() => setMenu(false)}
          className={`fixed inset-0 z-40 bg-black/50 transition-opacity duration-300 motion-reduce:transition-none ${menu ? "opacity-100" : "pointer-events-none opacity-0"}`}
        />
        <nav
          ref={panel}
          id="site-menu"
          aria-label="Main"
          className={`fixed top-0 right-0 bottom-0 z-40 flex w-[min(320px,85vw)] flex-col gap-1 border-l border-line bg-raised px-3 pt-3 pb-6 shadow-[-8px_0_32px_rgba(0,0,0,0.25)] transition-transform duration-300 ease-out motion-reduce:transition-none ${menu ? "translate-x-0" : "translate-x-full"}`}
        >
          <div className="mb-3 flex items-center justify-between pl-4">
            <span className="caption text-muted">Menu</span>
            <button type="button" className="su-iconbtn su-btn-ghost su-iconbtn-lg rounded-full" aria-label="Close menu" onClick={() => setMenu(false)}>
              <MenuIcon open={menu} />
            </button>
          </div>
          {NAV.map((n, i) => (
            <NavLink
              key={n.href}
              href={n.href}
              className={`${PILL} h-11 transition-[opacity,translate,background-color,color] duration-300 motion-reduce:transition-none ${menu ? "translate-x-0 opacity-100" : "translate-x-6 opacity-0"}`}
              style={{ transitionDelay: menu ? `${80 + i * 40}ms` : "0ms" }}
              onClick={() => setMenu(false)}
            >
              {n.label}
            </NavLink>
          ))}
          <div className="mt-auto flex flex-col pt-4">
            <AccountButton variant="menu" onNavigate={() => setMenu(false)} />
          </div>
        </nav>
      </div>
    </header>
  );
}
