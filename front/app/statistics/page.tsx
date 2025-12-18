"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts"
import { Loader2 } from "lucide-react"

interface MongoStats {
  totalProteins: number
  annotatedProteins: {
    count: number
    percentage: number
  }
  topEcNumbers: Array<{ _id: string; count: number }>
  topGoNumbers: Array<{ _id: string; count: number }>
  topInterproDomains: Array<{ _id: string; count: number }>
}

interface Neo4jStats {
  isolatedNodes: {
    count: number
    percentage: number
  }
  totalRelationships: number
  weightStats: {
    min: number
    max: number
    avg: number
  }
  topHubs: Array<{ id: string; name: string; connections: number }>
}

const COLORS = ["#3b82f6", "#06b6d4", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#6366f1"]

export default function StatisticsPage() {
  const [mongoStats, setMongoStats] = useState<MongoStats | null>(null)
  const [neo4jStats, setNeo4jStats] = useState<Neo4jStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function fetchStatistics() {
      try {
        setLoading(true)
        setError(null)

        const [mongoResponse, neo4jResponse] = await Promise.all([
          fetch("/api/statistics/mongodb"),
          fetch("/api/statistics/neo4j"),
        ])

        if (!mongoResponse.ok || !neo4jResponse.ok) {
          throw new Error("Failed to fetch statistics")
        }

        const mongoData = await mongoResponse.json()
        const neo4jData = await neo4jResponse.json()

        setMongoStats(mongoData)
        setNeo4jStats(neo4jData)
      } catch (err) {
        setError(err instanceof Error ? err.message : "An error occurred")
      } finally {
        setLoading(false)
      }
    }

    fetchStatistics()
  }, [])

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
              <Link
                href="/graph"
                className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                Graph Database
              </Link>
              <Link
                href="/statistics"
                className="text-sm font-medium text-foreground hover:text-primary transition-colors"
              >
                Statistics
              </Link>
            </nav>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-4xl font-bold mb-2">Database Statistics</h2>
          <p className="text-muted-foreground mb-8 leading-relaxed">
            Comprehensive analytics from MongoDB and Neo4j databases
          </p>

          {loading && (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <span className="ml-3 text-muted-foreground">Loading statistics...</span>
            </div>
          )}

          {error && (
            <div className="bg-destructive/10 border border-destructive text-destructive px-4 py-3 rounded-lg">
              Error: {error}
            </div>
          )}

          {!loading && !error && mongoStats && neo4jStats && (
            <div className="space-y-8">
              {/* MongoDB Statistics Section */}
              <div>
                <h3 className="text-2xl font-semibold mb-4">Protein Databank (MongoDB)</h3>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
                  <Card>
                    <CardHeader>
                      <CardTitle>Total Proteins</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-4xl font-bold text-primary">{mongoStats.totalProteins.toLocaleString()}</p>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Annotated Proteins</CardTitle>
                      <CardDescription>With EC or GO numbers</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <p className="text-4xl font-bold text-primary">
                        {mongoStats.annotatedProteins.count.toLocaleString()}
                      </p>
                      <p className="text-sm text-muted-foreground mt-2">
                        {mongoStats.annotatedProteins.percentage.toFixed(2)}% of total
                      </p>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Annotation Coverage</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={120}>
                        <PieChart>
                          <Pie
                            data={[
                              { name: "Annotated", value: mongoStats.annotatedProteins.count },
                              {
                                name: "Not Annotated",
                                value: mongoStats.totalProteins - mongoStats.annotatedProteins.count,
                              },
                            ]}
                            cx="50%"
                            cy="50%"
                            innerRadius={30}
                            outerRadius={50}
                            dataKey="value"
                          >
                            <Cell fill="#3b82f6" />
                            <Cell fill="#e5e7eb" />
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <Card>
                    <CardHeader>
                      <CardTitle>Top EC Numbers</CardTitle>
                      <CardDescription>Most frequent enzyme classifications</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={300}>
                        <BarChart data={mongoStats.topEcNumbers.slice(0, 8)}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="_id" angle={-45} textAnchor="end" height={80} />
                          <YAxis />
                          <Tooltip />
                          <Bar dataKey="count" fill="#3b82f6" />
                        </BarChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Top GO Numbers</CardTitle>
                      <CardDescription>Most frequent gene ontology terms</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={300}>
                        <BarChart data={mongoStats.topGoNumbers.slice(0, 8)}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="_id" angle={-45} textAnchor="end" height={80} />
                          <YAxis />
                          <Tooltip />
                          <Bar dataKey="count" fill="#06b6d4" />
                        </BarChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Top InterPro Domains</CardTitle>
                      <CardDescription>Most frequent protein domains</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={300}>
                        <BarChart data={mongoStats.topInterproDomains.slice(0, 8)}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="_id" angle={-45} textAnchor="end" height={80} />
                          <YAxis />
                          <Tooltip />
                          <Bar dataKey="count" fill="#10b981" />
                        </BarChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                </div>
              </div>

              {/* Neo4j Statistics Section */}
              <div>
                <h3 className="text-2xl font-semibold mb-4">Graph Database (Neo4j)</h3>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                  <Card>
                    <CardHeader>
                      <CardTitle>Isolated Nodes</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-4xl font-bold text-primary">
                        {neo4jStats.isolatedNodes.count.toLocaleString()}
                      </p>
                      <p className="text-sm text-muted-foreground mt-2">
                        {neo4jStats.isolatedNodes.percentage.toFixed(2)}% of nodes
                      </p>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Total Relationships</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-4xl font-bold text-primary">
                        {neo4jStats.totalRelationships.toLocaleString()}
                      </p>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Jaccard Weight Range</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        <div>
                          <span className="text-xs text-muted-foreground">Min:</span>
                          <span className="ml-2 font-semibold">{neo4jStats.weightStats.min.toFixed(4)}</span>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground">Max:</span>
                          <span className="ml-2 font-semibold">{neo4jStats.weightStats.max.toFixed(4)}</span>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground">Avg:</span>
                          <span className="ml-2 font-semibold">{neo4jStats.weightStats.avg.toFixed(4)}</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Network Connectivity</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={120}>
                        <PieChart>
                          <Pie
                            data={[
                              { name: "Connected", value: 100 - neo4jStats.isolatedNodes.percentage },
                              { name: "Isolated", value: neo4jStats.isolatedNodes.percentage },
                            ]}
                            cx="50%"
                            cy="50%"
                            innerRadius={30}
                            outerRadius={50}
                            dataKey="value"
                          >
                            <Cell fill="#10b981" />
                            <Cell fill="#ef4444" />
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                </div>

                <Card>
                  <CardHeader>
                    <CardTitle>Top Network Hubs</CardTitle>
                    <CardDescription>Proteins with the most connections</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={350}>
                      <BarChart data={neo4jStats.topHubs.slice(0, 10)} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis type="number" />
                        <YAxis dataKey="id" type="category" width={100} />
                        <Tooltip
                          content={({ active, payload }) => {
                            if (active && payload && payload[0]) {
                              const data = payload[0].payload
                              return (
                                <div className="bg-card border border-border p-3 rounded-lg shadow-lg">
                                  <p className="font-semibold">{data.id}</p>
                                  <p className="text-sm text-muted-foreground">{data.name}</p>
                                  <p className="text-sm mt-1">
                                    Connections: <span className="font-semibold">{data.connections}</span>
                                  </p>
                                </div>
                              )
                            }
                            return null
                          }}
                        />
                        <Bar dataKey="connections" fill="#8b5cf6" />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
