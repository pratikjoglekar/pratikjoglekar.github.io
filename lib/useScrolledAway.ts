"use client"

import { useEffect, useRef, useState } from "react"

/** Scroll distance (px) in one direction before a bar reacts, so jitter never flickers it. */
const THRESHOLD = 10
/** Near the top of the page a bar always shows. */
const TOP_ZONE = 40

/**
 * True while the reader is scrolling down, false again after a deliberate scroll up or
 * near the top. Shared by the case-study bar and the home header.
 */
export function useScrolledAway() {
  const [away, setAway] = useState(false)
  const anchor = useRef(0) // scroll position where the current direction began
  const lastY = useRef(0)

  useEffect(() => {
    lastY.current = anchor.current = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      // direction changed: restart measuring from here
      if (y > lastY.current !== lastY.current > anchor.current) anchor.current = lastY.current
      lastY.current = y
      if (y <= TOP_ZONE) return setAway(false)
      const moved = y - anchor.current
      if (moved > THRESHOLD) setAway(true)
      else if (moved < -THRESHOLD) setAway(false)
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  return away
}
