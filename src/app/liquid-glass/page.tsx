import type { Metadata } from "next";
import { GlassButton } from "@/components/liquid-glass";

export const metadata: Metadata = { title: "Liquid Glass" };

// Demo of the Liquid Glass kit (src/components/liquid-glass). Clear glass bends what sits
// behind it, so the buttons sit on a gradient where the refraction shows.
export default function LiquidGlassDemo() {
  return (
    <main className="flex flex-1 items-center justify-center bg-gradient-to-br from-sky-500 via-fuchsia-500 to-amber-400 p-8">
      <div className="flex flex-wrap items-center gap-2">
        <GlassButton size="lg">Clear glass</GlassButton>
        <GlassButton size="lg" material="tinted" className="bg-sky-500 text-white">
          Get started
        </GlassButton>
      </div>
    </main>
  );
}
