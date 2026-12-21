import HeroBackdrop from "@/components/HeroBackdrop"
import HeroSettle from "@/components/HeroSettle"
import { Stagger, StaggerItem } from "@/components/ds/Motion"

/*
 * Full-bleed hero: the light stream fills the first screen, tucked up under the header,
 * with the intro centred over it (the way Akai centres its headline over its arc of light).
 */
export default function Hero() {
  return (
    <HeroSettle
      backdrop={<HeroBackdrop />}
      className="relative isolate -mt-16 flex min-h-[88svh] items-center justify-center px-6 pt-24 pb-[22svh] md:-mt-20 md:pb-24 md:min-h-[92svh] md:px-16 md:pt-32"
    >

      {/* Intro lines rise in one after another on page load */}
      <Stagger immediate className="mx-auto flex max-w-5xl flex-col items-center text-center">
        {/* Three levels, read in order: a short lead-in that names the idea behind the
            light stream, the headline it introduces (set close, so they read as one
            thought), then the facts, a step further away and quieter. */}
        <StaggerItem as="p" className="mb-4 text-body font-medium text-graphite md:mb-5 md:text-subheading">
          I untangle first, then design.
        </StaggerItem>
        <StaggerItem
          as="h1"
          id="hero-title"
          className="max-w-4xl font-headline text-[2.5rem] leading-[1.08] font-bold tracking-[-0.02em] text-balance text-ink sm:text-hero"
        >
          Every product is a system before it is a screen.
        </StaggerItem>
        {/* One quiet line: title first (what recruiters scan for), then the kinds of products.
            Centred text cannot hide a dot that lands at the start of a wrapped line, so below
            laptop width the name and title take one line and the facts the next. */}
        <StaggerItem as="p" className="mt-7 text-body-sm text-graphite md:mt-8 md:text-body">
          {/* the title carries who Pratik is, so it gets a little more weight than the rest */}
          <span className="block font-medium text-ink lg:inline">
            {/* below laptop width the header has no room for the name, so it leads here */}
            <span className="lg:hidden">
              Pratik Joglekar
              <span aria-hidden>{"  ·  "}</span>
              <span className="sr-only">, </span>
            </span>
            Senior Product Designer
          </span>
          {["8+ years", "B2B SaaS", "Enterprise", "EdTech"].map((item, i) => (
            <span key={item} className="whitespace-nowrap max-[359px]:whitespace-normal">
              <span aria-hidden className={i === 0 ? "hidden lg:inline" : undefined}>
                {"  ·  "}
              </span>
              <span className="sr-only">, </span>
              {item}
            </span>
          ))}
        </StaggerItem>
      </Stagger>
    </HeroSettle>
  )
}
