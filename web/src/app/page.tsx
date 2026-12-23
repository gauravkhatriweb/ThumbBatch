import { Navbar } from "@/components/sections/Navbar"
import { Hero } from "@/components/sections/Hero"
import { BulkShowcase } from "@/components/sections/BulkShowcase"
import { Features } from "@/components/sections/Features"
import { HowItWorks } from "@/components/sections/HowItWorks"
import { Privacy } from "@/components/sections/Privacy"
import { Install } from "@/components/sections/Install"
import { FAQ } from "@/components/sections/FAQ"
import { FinalCTA } from "@/components/sections/FinalCTA"
import { Footer } from "@/components/sections/Footer"

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground overflow-x-clip">
      <Navbar />
      <main id="main-content" className="flex-1">
        <Hero />
        <div className="w-full h-px bg-gradient-to-r from-transparent via-border to-transparent" />
        <BulkShowcase />
        <div className="w-full h-px bg-gradient-to-r from-transparent via-border to-transparent" />
        <Features />
        <HowItWorks />
        <Privacy />
        <Install />
        <FAQ />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  )
}
