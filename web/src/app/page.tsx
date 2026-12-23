import { Navbar } from "@/components/sections/Navbar"
import { Hero } from "@/components/sections/Hero"
import { ProductShowcase } from "@/components/sections/ProductShowcase"
import { Benefits } from "@/components/sections/Benefits"
import { PrivacyOpenSource } from "@/components/sections/PrivacyOpenSource"
import { FinalCTA } from "@/components/sections/FinalCTA"
import { Footer } from "@/components/sections/Footer"

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground overflow-x-clip">
      <Navbar />
      <main id="main-content" className="flex-1">
        <Hero />
        <ProductShowcase />
        <Benefits />
        <PrivacyOpenSource />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  )
}
