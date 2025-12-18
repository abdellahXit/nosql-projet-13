import { type NextRequest, NextResponse } from "next/server"
import { MongoClient } from "mongodb"

// MongoDB connection 
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017"
const DB_NAME = process.env.MONGODB_DB_NAME || "protein_project"

let cachedClient: MongoClient | null = null

async function connectToDatabase() {
  if (cachedClient) {
    return cachedClient
  }

  const client = new MongoClient(MONGODB_URI)
  await client.connect()
  cachedClient = client
  return client
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { searchType, searchQuery, page = 1, limit = 10 } = body

    if (!searchQuery || !searchType) {
      return NextResponse.json({ error: "Search query and type are required" }, { status: 400 })
    }

    const client = await connectToDatabase()
    const db = client.db(DB_NAME)

    const collection = db.collection("proteins")

    // Build query based on search type
    let query: any
    if (searchType === "_id") {
      query = { _id: searchQuery }
    } else if (searchType === "protein_full_name") {
      query = { protein_full_name: { $regex: searchQuery, $options: "i" } }
    } else if (searchType === "protein_recommended_name") {
      query = { protein_recommended_name: { $regex: searchQuery, $options: "i" } }
    } else {
      return NextResponse.json({ error: "Invalid search type" }, { status: 400 })
    }

    // Calculate pagination
    const skip = (page - 1) * limit

    // Execute query with pagination
    const [proteins, total] = await Promise.all([
      collection.find(query).skip(skip).limit(limit).toArray(),
      collection.countDocuments(query),
    ])

    return NextResponse.json({
      proteins,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    })
  } catch (error) {
    console.error("[v0] MongoDB search error:", error)
    return NextResponse.json(
      { error: "Failed to search proteins", details: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    )
  }
}
