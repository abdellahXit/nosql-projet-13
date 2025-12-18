"use client"

import type React from "react"

import { useState, useRef, useEffect } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Search, Loader2 } from "lucide-react"
import { Label } from "@/components/ui/label"

export default function GraphPage() {
  const [searchQuery, setSearchQuery] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const vizRef = useRef<HTMLDivElement>(null)
  const neovisInstance = useRef<any>(null)

  useEffect(() => {
    return () => {
      if (neovisInstance.current) {
        neovisInstance.current = null
      }
    }
  }, [])

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!searchQuery.trim()) return

    setIsLoading(true)
    setError(null)

    try {
      const NeoVis = (await import("neovis.js")).default

      if (!vizRef.current) return

      vizRef.current.innerHTML = ""

      const cypherQuery = `
        MATCH path = (p:Protein {id: '${searchQuery}'})-[r1:SIMILAR_TO*1..2]-(neighbor:Protein)
        WITH p, relationships(path) as rels, nodes(path) as pathNodes
        UNWIND rels as rel
        RETURN DISTINCT startNode(rel) as source, rel, endNode(rel) as target
      `

      const config = {
        containerId: vizRef.current.id,
        neo4j: {
          serverUrl: "bolt://localhost:7687",
          serverUser: "neo4j",
          serverPassword: "password",
        },
        visConfig: {
          nodes: {
            shape: "dot",
            size: 25,
            font: {
              size: 14,
              color: "#1e293b",
            },
          },
          edges: {
            arrows: {
              to: { enabled: false },
              from: { enabled: false },
            },
            color: {
              color: "#06b6d4",
              highlight: "#eab308",
              hover: "#eab308",
            },
            width: 2,
            font: {
              size: 12,
              color: "#0e7490",
              background: "white",
              strokeWidth: 0,
            },
          },
          physics: {
            enabled: true,
            stabilization: {
              iterations: 200,
            },
            barnesHut: {
              gravitationalConstant: -8000,
              centralGravity: 0.3,
              springLength: 150,
              springConstant: 0.04,
            },
          },
          interaction: {
            hover: true,
            zoomView: true,
            dragView: true,
            navigationButtons: true,
          },
        },
        labels: {
          Protein: {
            label: "id",
            [NeoVis.NEOVIS_ADVANCED_CONFIG]: {
              function: {
                title: (node: any) => {
                  const id = node.properties.id || "N/A"
                  const entry = node.properties.entry_name || "N/A"
                  const name = node.properties.protein_recommended_name || "N/A"
                  return `ID: ${id}\nEntry: ${entry}\nName: ${name}`
                },
                color: (node: any) => {
                  if (node.properties.id === searchQuery) {
                    return "#3b82f6"
                  }
                  return "#10b981"
                },
              },
            },
          },
        },
        relationships: {
          SIMILAR_TO: {
            label: "weight",
            [NeoVis.NEOVIS_ADVANCED_CONFIG]: {
              function: {
                title: (edge: any) => {
                  const method = edge.properties.method || "Jaccard"
                  const weight = edge.properties.weight?.toFixed(2) || "N/A"
                  return `Method: ${method}\nWeight: ${weight}`
                },
              },
            },
          },
        },
        initialCypher: cypherQuery,
      }

      const viz = new NeoVis(config)
      neovisInstance.current = viz

      viz.registerOnEvent("completed", () => {
        setIsLoading(false)
        const network = viz.network
        if (network) {
          const nodes = network.body.data.nodes.get()
          if (nodes.length === 0) {
            setError("No protein found with the given ID")
          }
        }
      })

      viz.registerOnEvent("error", (error: any) => {
        setError("Failed to connect to Neo4j database. Please check your connection settings.")
        setIsLoading(false)
      })

      viz.render()
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-background">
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
                className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                Protein Databank
              </Link>
              <Link href="/graph" className="text-sm font-medium text-foreground hover:text-primary transition-colors">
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

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-4xl font-bold mb-2">Protein Graph Database</h2>
          <p className="text-muted-foreground mb-8 leading-relaxed">
            Search for proteins by ID and explore their relationships in the Neo4j graph database
          </p>

          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Search Protein Network</CardTitle>
              <CardDescription>Find a protein by ID and view its neighbors up to 2 levels deep</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSearch} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="searchQuery">Protein ID</Label>
                  <div className="flex gap-2">
                    <Input
                      id="searchQuery"
                      type="text"
                      placeholder="e.g., Q3UUN5"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="flex-1"
                    />
                    <Button type="submit" disabled={isLoading}>
                      {isLoading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Searching...
                        </>
                      ) : (
                        <>
                          <Search className="mr-2 h-4 w-4" />
                          Search
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </form>
            </CardContent>
          </Card>

          {error && (
            <Card className="mb-8 border-destructive">
              <CardContent className="pt-6">
                <p className="text-destructive">{error}</p>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Protein Network Visualization</CardTitle>
              <CardDescription>Interactive graph powered by Neo4j • Drag to pan • Scroll to zoom</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex gap-4 text-sm flex-wrap">
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 rounded-full bg-blue-500" />
                    <span>Query Protein</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 rounded-full bg-green-500" />
                    <span>Connected Proteins</span>
                  </div>
                  <Badge variant="secondary" className="ml-auto">
                    Hover over nodes and edges for details
                  </Badge>
                </div>

                <div className="border rounded-lg overflow-hidden bg-white" style={{ height: "700px" }}>
                  <div id="neo4j-viz" ref={vizRef} style={{ width: "100%", height: "100%" }} />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}
