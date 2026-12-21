"use client"

import { useRef } from "react"
import { m, useReducedMotion, useScroll, useTransform } from "motion/react"

/*
 * The hero settles as the page scrolls past it: the intro drifts up a little slower than
 * the page and fades, and the light stream behind it dims. (The stream also slows down
 * as it leaves; see HeroShader.) Still for reduced motion.
 */
export default function HeroSettle({
  className,
  backdrop,
  children,
}: {
  className?: string
  backdrop: React.ReactNode
  children: React.ReactNode
}) {
  const ref = useRef<HTMLElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] })
  const y = useTransform(scrollYProgress, [0, 1], [0, 110])
  const fade = useTransform(scrollYProgress, [0, 0.7], [1, 0])
  const dim = useTransform(scrollYProgress, [0, 1], [1, 0.35])

  return (
    <section ref={ref} aria-labelledby="hero-title" className={className}>
      <m.div className="absolute inset-0 -z-10" style={reduce ? undefined : { opacity: dim }}>
        {backdrop}
      </m.div>
      <m.div className="flex w-full justify-center" style={reduce ? undefined : { y, opacity: fade }}>
        {children}
      </m.div>
    </section>
  )
}
