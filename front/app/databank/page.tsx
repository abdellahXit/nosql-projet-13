"use client"

import { useState, useRef } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"
import { Search, Loader2 } from "lucide-react"
import { ProteinCard } from "@/components/protein-card"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

interface Protein {
  _id: string
  entry_name?: string
  sequence?: string
  interpro_list?: string[]
  ec_numbers?: string[]
  go_numbers?: string[]
  protein_full_name?: string
  protein_recommended_name?: string
}

export default function DatabankPage() {
  const [searchType, setSearchType] = useState<"_id" | "protein_full_name" | "protein_recommended_name">("_id")
  const [searchQuery, setSearchQuery] = useState("")
  const [proteins, setProteins] = useState<Protein[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalCount, setTotalCount] = useState(0)
  const resultsPerPage = 10
  const resultsRef = useRef<HTMLDivElement>(null)

  const handleSearch = async (page = 1) => {
    if (!searchQuery.trim()) {
      setError("Please enter a search query")
      return
    }

    setLoading(true)
    setError(null)
    setCurrentPage(page)

    try {
      const response = await fetch("/api/proteins/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          searchType,
          searchQuery: searchQuery.trim(),
          page,
          limit: resultsPerPage,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to search proteins")
      }

      setProteins(data.proteins)
      setTotalCount(data.total)

      if (page > 1 && resultsRef.current) {
        resultsRef.current.scrollIntoView({ behavior: "smooth", block: "start" })
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
      setProteins([])
    } finally {
      setLoading(false)
    }
  }

  const totalPages = Math.ceil(totalCount / resultsPerPage)

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold text-foreground">ProteinDB</h1>
            <nav className="flex gap-6">
              <Link
                href="/"
                className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                Home
              </Link>
              <Link
                href="/databank"
                className="text-sm font-medium text-foreground hover:text-primary transition-colors"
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

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-4xl font-bold mb-2">Protein Databank</h2>
          <p className="text-muted-foreground mb-8 leading-relaxed">
            Search the MongoDB protein collection by ID, full name, or recommended name
          </p>

          {/* Search Form */}
          <Card className="p-6 mb-8">
            <div className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="search-type">Search By</Label>
                  <Select value={searchType} onValueChange={(value: any) => setSearchType(value)}>
                    <SelectTrigger id="search-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_id">Protein ID</SelectItem>
                      <SelectItem value="protein_full_name">Full Name</SelectItem>
                      <SelectItem value="protein_recommended_name">Recommended Name</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="search-query">Search Query</Label>
                  <div className="flex gap-2">
                    <Input
                      id="search-query"
                      placeholder={searchType === "_id" ? "e.g., A0A024QYR9" : "Enter protein name"}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSearch(1)}
                      className="flex-1"
                    />
                    <Button onClick={() => handleSearch(1)} disabled={loading}>
                      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
              </div>

              {error && <div className="bg-destructive/10 text-destructive px-4 py-3 rounded-lg text-sm">{error}</div>}
            </div>
          </Card>

          {/* Results */}
          {proteins.length > 0 && (
            <div className="space-y-6" ref={resultsRef}>
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  Found {totalCount} protein{totalCount !== 1 ? "s" : ""}
                  {totalPages > 1 && ` (Page ${currentPage} of ${totalPages})`}
                </p>
              </div>

              <div className="space-y-4">
                {proteins.map((protein) => (
                  <ProteinCard key={protein._id} protein={protein} />
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 pt-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleSearch(currentPage - 1)}
                    disabled={currentPage === 1 || loading}
                  >
                    Previous
                  </Button>

                  <div className="flex gap-1">
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let pageNum
                      if (totalPages <= 5) {
                        pageNum = i + 1
                      } else if (currentPage <= 3) {
                        pageNum = i + 1
                      } else if (currentPage >= totalPages - 2) {
                        pageNum = totalPages - 4 + i
                      } else {
                        pageNum = currentPage - 2 + i
                      }

                      return (
                        <Button
                          key={pageNum}
                          variant={currentPage === pageNum ? "default" : "outline"}
                          size="sm"
                          onClick={() => handleSearch(pageNum)}
                          disabled={loading}
                        >
                          {pageNum}
                        </Button>
                      )
                    })}
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleSearch(currentPage + 1)}
                    disabled={currentPage === totalPages || loading}
                  >
                    Next
                  </Button>
                </div>
              )}
            </div>
          )}

          {!loading && proteins.length === 0 && searchQuery && (
            <Card className="p-12 text-center">
              <p className="text-muted-foreground">No proteins found. Try a different search query.</p>
            </Card>
          )}
        </div>
      </main>
    </div>
  )
}
