"use client";

import { MeshGradient, PulsingBorder } from "@paper-design/shaders-react";
import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useSyncExternalStore, type ReactNode } from "react";
import { SAMPLE_HREF } from "@/lib/brand";

// Landing hero after Loxt-Mozzi's "Shader Showcase" on 21st.dev: two animated
// mesh gradients behind the headline and a pulsing badge in the corner, recoloured
// to the Lithos palette (pure black, lichen lime, the evidence cyan and red). It
// runs edge to edge and slides up under the sticky pill nav, which floats on top;
// the site header stays the only nav, so the showcase's own header is left out.

const LIME = "#ccff00";
const CYAN = "#00d9ff";
const RED = "#ff4d2e";

// Height of the sticky header (12px top padding + 56px pill); the hero starts this far up.
const NAV_HEIGHT = 68;

// Fades and lifts one piece of the hero in; pieces pass rising delays to stagger.
export function Rise({ delay = 0, className, children }: { delay?: number; className?: string; children: ReactNode }) {
  const still = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={still ? false : { opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

// Headline words in a slowly drifting lime-to-cyan gradient.
export function GlowText({ children }: { children: ReactNode }) {
  const still = useReducedMotion();
  return (
    <motion.span
      className="bg-[linear-gradient(110deg,#ffffff_0%,#ccff00_35%,#00d9ff_65%,#ffffff_100%)] bg-[length:200%_100%] bg-clip-text text-transparent"
      animate={still ? undefined : { backgroundPosition: ["0% 50%", "100% 50%", "0% 50%"] }}
      transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
    >
      {children}
    </motion.span>
  );
}

// Circle path for the badge's rotating label; textLength makes the text close the loop.
const RING = "M 50,50 m -38,0 a 38,38 0 1,1 76,0 a 38,38 0 1,1 -76,0";
const RING_LENGTH = 2 * Math.PI * 38;

// The shaders throw without WebGL, so check once and fall back to the CSS glow.
let webgl: boolean | undefined;
function hasWebGL(): boolean {
  if (webgl === undefined) {
    try {
      webgl = !!document.createElement("canvas").getContext("webgl2");
    } catch {
      webgl = false;
    }
  }
  return webgl;
}
const noop = () => () => {};

export function HeroShader({ children }: { children: ReactNode }) {
  const still = useReducedMotion();
  const speed = still ? 0 : 1;
  const shaders = useSyncExternalStore(noop, hasWebGL, () => false);

  return (
    <section
      id="check"
      data-hero
      data-theme="dark"
      className="relative isolate overflow-hidden bg-[#000000] text-ink"
      style={{ marginTop: -NAV_HEIGHT }}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {/* Shown if WebGL is off; the shaders paint over it. */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_90%_70%_at_50%_100%,color-mix(in_srgb,var(--accent)_22%,transparent)_0%,transparent_70%)]" />
        {shaders && (
          <>
            <MeshGradient
              className="absolute inset-0 h-full w-full"
              colors={["#000000", LIME, "#000000", "#000000", CYAN, "#000000"]}
              distortion={0.8}
              swirl={0.12}
              grainOverlay={0.12}
              speed={0.3 * speed}
              maxPixelCount={1920 * 1080}
            />
            <MeshGradient
              className="absolute inset-0 h-full w-full opacity-20 mix-blend-screen"
              colors={["#000000", "#ffffff", CYAN, "#000000"]}
              distortion={1}
              swirl={0.6}
              speed={0.2 * speed}
              maxPixelCount={1280 * 720}
            />
          </>
        )}
        {/* Darken behind the text so it stays readable over the brightest swirls. */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_55%_at_50%_48%,rgba(0,0,0,0.72)_0%,rgba(0,0,0,0.35)_60%,transparent_100%)]" />
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/60 to-transparent" />
      </div>

      <div
        className="relative z-10 flex min-h-[max(640px,100svh)] items-center justify-center px-[clamp(16px,4vw,48px)] pt-[calc(var(--nav)+clamp(32px,6vw,80px))] pb-[clamp(88px,10vw,128px)]"
        style={{ ["--nav" as string]: `${NAV_HEIGHT}px` }}
      >
        {children}
      </div>

      {/* Corner badge: a pulsing ring with a rotating label, linking to the sample report. */}
      <Link
        href={SAMPLE_HREF}
        aria-label="See a sample report"
        className="group absolute right-[clamp(16px,3vw,32px)] bottom-[clamp(16px,3vw,32px)] z-20 hidden h-24 w-24 items-center justify-center rounded-full no-underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--focus)] md:flex"
      >
        {shaders ? (
          <PulsingBorder
            colors={[LIME, CYAN, RED, "#ffffff"]}
            colorBack="#00000000"
            roundness={1}
            thickness={0.1}
            softness={0.2}
            intensity={5}
            spots={5}
            spotSize={0.1}
            pulse={0.1}
            smoke={0.5}
            smokeSize={4}
            scale={0.65}
            speed={1.5 * speed}
            style={{ width: 64, height: 64, borderRadius: "50%" }}
          />
        ) : (
          <span className="h-16 w-16 rounded-full border-2 border-[#ccff00] shadow-[0_0_24px_#ccff00,inset_0_0_12px_#00d9ff]" />
        )}
        <motion.svg
          aria-hidden
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 100 100"
          animate={still ? undefined : { rotate: 360 }}
          transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
        >
          <defs>
            <path id="hero-ring" d={RING} />
          </defs>
          <text className="fill-white/80 font-mono text-[8.5px] font-medium uppercase transition-colors group-hover:fill-[#ccff00]">
            <textPath href="#hero-ring" textLength={RING_LENGTH} lengthAdjust="spacing">
              See a sample report • Lithos •
            </textPath>
          </text>
        </motion.svg>
        <span aria-hidden className="absolute text-[18px] leading-none text-white transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
          ↗
        </span>
      </Link>
    </section>
  );
}
