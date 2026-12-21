import Link from "next/link"
import Monogram from "@/components/ds/Monogram"
import HeaderBar from "@/components/HeaderBar"
import HeaderNav from "@/components/HeaderNav"
import { SoundToggle } from "@/components/ds/UiSounds"
import ThemeToggle from "@/components/ds/ThemeToggle"
import AskAboutThis from "@/components/case-study/AskAboutThis"

export default function SiteHeader() {
  return (
    // pinned, and tucks away while reading down (components/HeaderBar.tsx)
    <HeaderBar>
    <header className="relative z-10 mx-auto flex h-16 w-full max-w-page items-center justify-between px-6 md:h-20 md:px-16">
      <Link
        href="/"
        data-sound="logo"
        aria-label="Pratik Joglekar, home"
        className="group -ml-1.5 inline-flex h-11 items-center rounded-full text-ink lg:gap-2 lg:pr-2"
      >
        <span className="inline-flex h-11 w-11 items-center justify-center">
          <Monogram part className="h-7 w-7 md:h-8 md:w-8" />
        </span>
        {/* The name as a wordmark beside the monogram, from laptop width up. Narrower
            screens have no room in the header, so the hero's role line carries it there. */}
        <span aria-hidden className="hidden text-body font-semibold tracking-[-0.01em] lg:inline">
          Pratik Joglekar
        </span>
      </Link>

      {/* The two ways to act (LinkedIn, Email) are always in reach, on every screen size */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        <HeaderNav />
        {/* Sutra, the portfolio assistant: the same pill as on the case studies */}
        <AskAboutThis compact label="Ask Sutra" />
        <div className="-mr-2 flex items-center">
          <ThemeToggle />
          <SoundToggle />
        </div>
      </div>
    </header>
    </HeaderBar>
  )
}
