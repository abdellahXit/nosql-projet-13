import { NextResponse } from "next/server"
import neo4j from "neo4j-driver"

const uri = process.env.NEO4J_URI || "bolt://localhost:7687"
const user = process.env.NEO4J_USER || "neo4j"
const password = process.env.NEO4J_PASSWORD || "password"

export async function GET() {
  const driver = neo4j.driver(uri, neo4j.auth.basic(user, password))
  const session = driver.session()

  try {
    // Total nodes
    const totalNodesResult = await session.run("MATCH (p:Protein) RETURN count(p) as total")
    const totalNodes = totalNodesResult.records[0].get("total").toNumber()

    // Isolated nodes
    const isolatedNodesResult = await session.run(
      "MATCH (p:Protein) WHERE NOT (p)-[:SIMILAR_TO]-() RETURN count(p) as isolated",
    )
    const isolatedCount = isolatedNodesResult.records[0].get("isolated").toNumber()

    // Total relationships
    const relationshipsResult = await session.run("MATCH ()-[r:SIMILAR_TO]-() RETURN count(r) as total")
    const totalRelationships = relationshipsResult.records[0].get("total").toNumber()

    // Weight statistics
    const weightStatsResult = await session.run(
      "MATCH ()-[r:SIMILAR_TO]-() RETURN min(r.weight) as min, max(r.weight) as max, avg(r.weight) as avg",
    )
    const weightStats = {
      min: weightStatsResult.records[0].get("min"),
      max: weightStatsResult.records[0].get("max"),
      avg: weightStatsResult.records[0].get("avg"),
    }

    // Top hubs 
    const topHubsResult = await session.run(
      `MATCH (p:Protein)-[r:SIMILAR_TO]-()
       WITH p, count(r) as connections
       ORDER BY connections DESC
       LIMIT 10
       RETURN p.id as id, p.protein_recommended_name as name, connections`,
    )
    const topHubs = topHubsResult.records.map((record) => ({
      id: record.get("id"),
      name: record.get("name") || "Unknown",
      connections: record.get("connections").toNumber(),
    }))

    return NextResponse.json({
      isolatedNodes: {
        count: isolatedCount,
        percentage: totalNodes > 0 ? (isolatedCount / totalNodes) * 100 : 0,
      },
      totalRelationships,
      weightStats,
      topHubs,
    })
  } catch (error) {
    console.error("Neo4j statistics error:", error)
    return NextResponse.json({ error: "Failed to fetch Neo4j statistics" }, { status: 500 })
  } finally {
    await session.close()
    await driver.close()
  }
}
