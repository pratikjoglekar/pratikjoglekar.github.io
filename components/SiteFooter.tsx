import { ArrowUpRight } from "lucide-react"
import { Eyebrow } from "@/components/ds/primitives"
import CopyEmailButton from "@/components/CopyEmailButton"
import { Reveal } from "@/components/ds/Motion"
import WaveText from "@/components/ds/WaveText"
import { MONOGRAM_PATHS, MONOGRAM_VIEWBOX } from "@/components/ds/Monogram"
import { contact } from "@/lib/projects"

/* Only what the rest of the page does not already say: the email is here once (with
   Copy), plus the two profiles. */
const links = [
  { label: "LinkedIn", href: contact.linkedin },
  { label: "Mentoring on ADPList", href: contact.mentoring },
]

/*
 * Site-wide footer, laid out after Runner's (Mobbin): a panel framed by hairlines, the
 * closing ask in the serif, a short list of links, and the monogram large and hatched,
 * sinking off the bottom edge. Colours and type are the site's own: the panel is the
 * case study card colour, the lines are stone, the text ink and smoke, so it follows
 * the theme like everything else.
 */
export default function SiteFooter() {
  return (
    <footer
      aria-labelledby="contact-title"
      className="pt-12 pb-[calc(1.5rem+env(safe-area-inset-bottom))] md:pt-16"
    >
      <Reveal className="group relative isolate overflow-hidden rounded-card-lg bg-warm-taupe">
        {/* the frame: one vertical hairline, and a horizontal one under the ask */}
        <span aria-hidden className="absolute inset-y-0 left-6 w-px bg-stone md:left-[22%]" />

        {/* the monogram, hatched in the hairline colour and cut off by the bottom edge.
            Its lines drift slowly while the footer is hovered (.hatch-drift, globals.css). */}
        <svg
          aria-hidden
          viewBox={MONOGRAM_VIEWBOX}
          className="absolute -right-[4%] -bottom-[6%] -z-10 w-48 text-ash/35 sm:w-56 md:right-auto md:-bottom-[4%] md:left-[3%] md:w-[min(30%,320px)]"
        >
          <defs>
            <pattern id="footer-hatch" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="12" stroke="currentColor" strokeWidth="5" />
            </pattern>
            <clipPath id="footer-mono">
              {MONOGRAM_PATHS.map((d) => (
                <path key={d} d={d} />
              ))}
            </clipPath>
          </defs>
          <g clipPath="url(#footer-mono)">
            <rect className="hatch-drift" x="100" y="300" width="900" height="860" fill="url(#footer-hatch)" />
          </g>
        </svg>

        <div className="pt-10 pr-6 pl-12 md:pt-14 md:pr-12 md:pl-[calc(22%+3rem)]">
          <Eyebrow as="h2" id="contact-title">
            Contact
          </Eyebrow>
          {/* The closing ask: says what Pratik is looking for, so the right people write */}
          <p className="mt-4 max-w-3xl font-headline text-heading font-light text-ink md:text-display">
            Hiring for a Senior+ role? Let&rsquo;s talk.
          </p>
          {/* The address is always visible. data-copy-scope: Copy plays the wave under it once */}
          <div data-copy-scope className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 md:mt-8">
            <a href={`mailto:${contact.email}`} className="wave-trigger max-w-full text-body-lg break-all text-ink">
              <WaveText text={contact.email} />
            </a>
            <CopyEmailButton />
          </div>
        </div>

        <div aria-hidden className="mt-10 ml-6 h-px bg-stone md:mt-14 md:ml-[22%]" />

        <div className="flex flex-col gap-8 pt-6 pr-6 pb-36 pl-12 sm:pb-44 md:min-h-[200px] md:flex-row md:items-start md:justify-between md:pr-12 md:pb-8 md:pl-[calc(22%+3rem)]">
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-body-sm">
            {links.map((l) => (
              <li key={l.label}>
                <a
                  href={l.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex items-center gap-1 text-ink decoration-ash underline-offset-4 hover:underline"
                >
                  {l.label}
                  <ArrowUpRight aria-hidden className="h-3.5 w-3.5 text-smoke transition-colors group-hover:text-ink" />
                </a>
              </li>
            ))}
          </ul>
          <p className="text-body-sm text-smoke md:self-end">© {new Date().getFullYear()} Pratik Joglekar</p>
        </div>
      </Reveal>
    </footer>
  )
}
