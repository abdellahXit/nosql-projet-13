import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Database, Network, BarChart3 } from "lucide-react"

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold text-foreground">ProteinDB</h1>
            <nav className="flex gap-6">
              <Link href="/" className="text-sm font-medium text-foreground hover:text-primary transition-colors">
                Home
              </Link>
              <Link
                href="/databank"
                className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                Protein Databank
              </Link>
              <Link
                href="/graph"
                className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                Graph Database
              </Link>
              <Link
                href="/statistics"
                className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                Statistics
              </Link>
            </nav>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="container mx-auto px-4 py-20">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-5xl font-bold text-balance mb-6">Explore Protein Data with Advanced Search</h2>
          <p className="text-xl text-muted-foreground text-pretty mb-8 leading-relaxed">
            Access comprehensive protein information from MongoDB and Neo4j databases. Search by protein ID, name, or
            function to discover detailed molecular data.
          </p>
          <Button asChild size="lg" className="text-base">
            <Link href="/databank">Start Searching</Link>
          </Button>
        </div>
      </section>

      {/* Features */}
      <section className="container mx-auto px-4 py-16">
        <div className="grid md:grid-cols-3 gap-6">
          <Card className="border-2 hover:border-primary transition-colors">
            <CardHeader>
              <Database className="h-12 w-12 mb-4 text-primary" />
              <CardTitle>Protein Databank</CardTitle>
              <CardDescription className="leading-relaxed">
                Query MongoDB collections with protein sequences, EC numbers, GO terms, and InterPro annotations
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline" className="w-full bg-transparent">
                <Link href="/databank">Access Databank</Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="border-2 hover:border-primary transition-colors">
            <CardHeader>
              <Network className="h-12 w-12 mb-4 text-primary" />
              <CardTitle>Graph Database</CardTitle>
              <CardDescription className="leading-relaxed">
                Explore protein relationships and interactions through Neo4j graph visualization
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline" className="w-full bg-transparent">
                <Link href="/graph">Explore Graphs</Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="border-2 hover:border-primary transition-colors">
            <CardHeader>
              <BarChart3 className="h-12 w-12 mb-4 text-primary" />
              <CardTitle>Statistics</CardTitle>
              <CardDescription className="leading-relaxed">
                Analyze protein datasets with comprehensive statistical visualizations and insights
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline" className="w-full bg-transparent">
                <Link href="/statistics">View Statistics</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  )
}
