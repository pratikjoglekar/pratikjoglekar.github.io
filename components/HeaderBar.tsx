"use client"

import { useEffect, useState } from "react"
import { useAskMe } from "@/components/AskMe"
import { useScrolledAway } from "@/lib/useScrolledAway"
import { cn } from "@/lib/utils"

/*
 * The home header's shell. At the top it sits clear over the hero; once the page moves
 * it stays pinned with a frosted background, tucks away while reading down and slides
 * back on a deliberate scroll up, like the case-study bar. It stays while keyboard focus
 * is inside it or Sutra is open.
 */
export default function HeaderBar({ children }: { children: React.ReactNode }) {
  const away = useScrolledAway()
  const { isOpen: sutraOpen } = useAskMe()
  const [focused, setFocused] = useState(false)
  const [atTop, setAtTop] = useState(true)

  useEffect(() => {
    const onScroll = () => setAtTop(window.scrollY < 8)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  const hidden = away && !focused && !sutraOpen
  return (
    <div
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false)
      }}
      className={cn(
        "sticky top-0 z-40 border-b transition-[translate,background-color,border-color] ease-[cubic-bezier(0.22,1,0.36,1)]",
        hidden ? "-translate-y-full duration-[400ms]" : "translate-y-0 duration-[600ms]",
        atTop ? "border-transparent bg-transparent" : "border-stone bg-eggshell/85 backdrop-blur-md"
      )}
    >
      {children}
    </div>
  )
}
