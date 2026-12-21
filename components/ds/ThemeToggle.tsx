"use client"

import { useEffect, useSyncExternalStore } from "react"
import { Moon, Sun } from "lucide-react"
import { cn } from "@/lib/utils"

/*
 * Light / dark switch, in the home header and the case-study bar. Light is the default;
 * a visitor's choice is remembered in localStorage, and a script in app/layout.tsx
 * applies it before the first paint, so there is no light flash.
 */
type Theme = "light" | "dark"
const KEY = "pj-theme"
const EVENT = "pj-theme-change"

function read(): Theme {
  try {
    return localStorage.getItem(KEY) === "dark" ? "dark" : "light"
  } catch {
    return "light"
  }
}
function subscribe(fn: () => void) {
  window.addEventListener(EVENT, fn)
  return () => window.removeEventListener(EVENT, fn)
}

export default function ThemeToggle({ className }: { className?: string }) {
  const theme = useSyncExternalStore(subscribe, read, () => "light" as Theme)

  useEffect(() => {
    const html = document.documentElement
    if (theme === "dark") html.setAttribute("data-theme", "dark")
    else html.removeAttribute("data-theme")
  }, [theme])

  function toggle(e: React.MouseEvent<HTMLButtonElement>) {
    const html = document.documentElement
    const next: Theme = theme === "dark" ? "light" : "dark"
    const apply = () => {
      // set it right away (not on the next render), so a transition snapshot sees it
      if (next === "dark") html.setAttribute("data-theme", "dark")
      else html.removeAttribute("data-theme")
      try {
        localStorage.setItem(KEY, next)
      } catch {
        /* private mode: lasts for this page view */
      }
      window.dispatchEvent(new Event(EVENT))
    }

    // The new theme spreads out in a circle from the toggle. Where the browser cannot do
    // that, or motion is reduced, it is a short cross-fade instead.
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (!document.startViewTransition || reduce) {
      html.classList.add("theme-fade")
      window.setTimeout(() => html.classList.remove("theme-fade"), 450)
      apply()
      return
    }
    const r = e.currentTarget.getBoundingClientRect()
    const x = r.left + r.width / 2
    const y = r.top + r.height / 2
    const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    html.classList.add("theme-reveal")
    const vt = document.startViewTransition(apply)
    vt.ready.then(() =>
      html.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
        { duration: 650, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" }
      )
    )
    vt.finished.finally(() => html.classList.remove("theme-reveal"))
  }

  const dark = theme === "dark"
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
      className={cn(
        "inline-flex h-9 w-9 items-center justify-center rounded-full text-smoke transition-colors hover:bg-warm-taupe hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
        className
      )}
    >
      {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  )
}
