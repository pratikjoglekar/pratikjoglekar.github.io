import SiteHeader from "@/components/SiteHeader"
import Hero from "@/components/Hero"
import Projects from "@/components/Projects"
import About from "@/components/About"
import SiteFooter from "@/components/SiteFooter"

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="w-full outline-none">
        {/* The hero runs edge to edge; everything after it sits in the page column */}
        <Hero />
        <div className="mx-auto w-full max-w-page px-6 md:px-16">
          <Projects />
          <About />
          <SiteFooter />
        </div>
      </main>
    </>
  )
}
