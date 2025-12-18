import { type NextRequest, NextResponse } from "next/server"
import neo4j from "neo4j-driver"

const NEO4J_URI = process.env.NEO4J_URI || "bolt://localhost:7687"
const NEO4J_USER = process.env.NEO4J_USER || "neo4j"
const NEO4J_PASSWORD = process.env.NEO4J_PASSWORD || "password"

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const searchType = searchParams.get("searchType")
  const query = searchParams.get("query")

  if (!query || !searchType) {
    return NextResponse.json({ error: "Missing required parameters" }, { status: 400 })
  }

  let driver
  try {
    driver = neo4j.driver(NEO4J_URI, neo4j.auth.basic(NEO4J_USER, NEO4J_PASSWORD))

    const session = driver.session()

    try {
      // Build Cypher query based on search type
      let cypherQuery
      if (searchType === "id") {
        cypherQuery = `
          MATCH (p:Protein {id: $query})
          OPTIONAL MATCH (p)-[r1:SIMILAR_TO]-(n1:Protein)
          OPTIONAL MATCH (n1)-[r2:SIMILAR_TO]-(n2:Protein)
          WHERE n2.id <> p.id
          RETURN p, 
                 collect(DISTINCT n1) as neighbors1, 
                 collect(DISTINCT n2) as neighbors2,
                 collect(DISTINCT r1) as rels1,
                 collect(DISTINCT r2) as rels2
        `
      } else {
        cypherQuery = `
          MATCH (p:Protein)
          WHERE p.protein_recommended_name CONTAINS $query
          WITH p LIMIT 1
          OPTIONAL MATCH (p)-[r1:SIMILAR_TO]-(n1:Protein)
          OPTIONAL MATCH (n1)-[r2:SIMILAR_TO]-(n2:Protein)
          WHERE n2.id <> p.id
          RETURN p, 
                 collect(DISTINCT n1) as neighbors1, 
                 collect(DISTINCT n2) as neighbors2,
                 collect(DISTINCT r1) as rels1,
                 collect(DISTINCT r2) as rels2
        `
      }

      const result = await session.run(cypherQuery, { query })

      if (result.records.length === 0) {
        return NextResponse.json({ nodes: [], relationships: [] })
      }

      const record = result.records[0]
      const centerProtein = record.get("p")
      const neighbors1 = record.get("neighbors1")
      const neighbors2 = record.get("neighbors2")
      const rels1 = record.get("rels1")
      const rels2 = record.get("rels2")

      // Build nodes array
      const nodes = []
      const nodeIds = new Set()

      // Add center protein
      if (centerProtein) {
        const props = centerProtein.properties
        nodes.push({
          id: props.id,
          entry_name: props.entry_name || "",
          protein_recommended_name: props.protein_recommended_name || "",
          level: 0,
        })
        nodeIds.add(props.id)
      }

      // Add level 1 neighbors
      neighbors1.forEach((node: any) => {
        if (node && !nodeIds.has(node.properties.id)) {
          const props = node.properties
          nodes.push({
            id: props.id,
            entry_name: props.entry_name || "",
            protein_recommended_name: props.protein_recommended_name || "",
            level: 1,
          })
          nodeIds.add(props.id)
        }
      })

      // Add level 2 neighbors
      neighbors2.forEach((node: any) => {
        if (node && !nodeIds.has(node.properties.id)) {
          const props = node.properties
          nodes.push({
            id: props.id,
            entry_name: props.entry_name || "",
            protein_recommended_name: props.protein_recommended_name || "",
            level: 2,
          })
          nodeIds.add(props.id)
        }
      })

      // Build relationships array
      const relationships = []
      const processedRels = new Set()

      const addRelationship = (rel: any) => {
        if (!rel) return

        const startId = rel.start.properties?.id || rel.startNodeElementId
        const endId = rel.end.properties?.id || rel.endNodeElementId
        const relKey = `${startId}-${endId}`
        const relKeyReverse = `${endId}-${startId}`

        // Avoid duplicate relationships (since they're undirected)
        if (!processedRels.has(relKey) && !processedRels.has(relKeyReverse)) {
          const props = rel.properties
          relationships.push({
            source: startId,
            target: endId,
            method: props.method || "Jaccard",
            weight: props.weight || 0,
          })
          processedRels.add(relKey)
        }
      }

      rels1.forEach(addRelationship)
      rels2.forEach(addRelationship)

      return NextResponse.json({ nodes, relationships })
    } finally {
      await session.close()
    }
  } catch (error) {
    console.error("Neo4j Error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to query Neo4j" },
      { status: 500 },
    )
  } finally {
    if (driver) {
      await driver.close()
    }
  }
}
