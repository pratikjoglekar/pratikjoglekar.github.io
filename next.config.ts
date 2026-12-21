import type { NextConfig } from "next";

// Tools that live in their own Vercel projects but appear under this site's address.
// MOCHI_ORIGIN is Mochi's own Vercel address (Mochi project → Settings → Domains).
const MOCHI_ORIGIN = (process.env.MOCHI_ORIGIN || "https://mochi-orpin.vercel.app").replace(/\/$/, "");

const nextConfig: NextConfig = {
  // 92 is for the case study covers, whose small UI text blurs at the default 75
  images: { qualities: [75, 92] },
  // The chat API reads this file at runtime; make sure it is bundled with the function.
  outputFileTracingIncludes: {
    "/api/chat": ["./components/data/portfolio.txt"],
  },
  async rewrites() {
    return [
      // pratikjoglekar.com/mochi is served by the Mochi project.
      { source: "/mochi", destination: `${MOCHI_ORIGIN}/mochi` },
      { source: "/mochi/:path*", destination: `${MOCHI_ORIGIN}/mochi/:path*` },
      // One private page for feedback from all tools (password protected).
      { source: "/notes", destination: `${MOCHI_ORIGIN}/mochi/notes` },
    ];
  },
};

export default nextConfig;
