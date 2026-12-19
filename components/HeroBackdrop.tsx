import HeroShader from "@/components/HeroShader"

/*
 * The hero's background: saffron and cobalt light, tangled and looping on the left,
 * bending like light around a black hole into one star and a single beam. Drawn live
 * in WebGL (HeroShader), which follows the theme and pauses off screen; reduced motion
 * gets a still frame.
 *
 * A soft wash of the page colour (light or dark) sits behind the words so they stay
 * easy to read, and the bottom edge fades into the page so there is no seam.
 */
export default function HeroBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <HeroShader />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_48%_42%_at_50%_50%,color-mix(in_srgb,var(--color-eggshell)_82%,transparent),color-mix(in_srgb,var(--color-eggshell)_35%,transparent)_60%,transparent_80%)]" />
      <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-b from-transparent to-eggshell" />
      <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-t from-transparent to-eggshell/70" />
    </div>
  )
}
