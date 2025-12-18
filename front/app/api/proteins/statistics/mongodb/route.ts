import { NextResponse } from "next/server"
import { MongoClient } from "mongodb"

const uri = process.env.MONGODB_URI || "mongodb://localhost:27017"
const dbName = process.env.MONGODB_DB_NAME || "proteindb"

export async function GET() {
  const client = new MongoClient(uri)

  try {
    await client.connect()
    const db = client.db(dbName)
    const collection = db.collection("proteins")

    // Total proteins
    const totalProteins = await collection.countDocuments()

    // Annotated proteins (have ec_numbers or go_numbers)
    const annotatedCount = await collection.countDocuments({
      $or: [
        { ec_numbers: { $exists: true, $not: { $in: [[], null] } } },
        { go_numbers: { $exists: true, $not: { $in: [[], null] } } },
      ],
    })

    // Top EC numbers
    const topEcNumbers = await collection
      .aggregate([
        { $match: { ec_numbers: { $exists: true, $not: { $in: [[], null] } } } },
        { $unwind: "$ec_numbers" },
        { $group: { _id: "$ec_numbers", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ])
      .toArray()

    // Top GO numbers
    const topGoNumbers = await collection
      .aggregate([
        { $match: { go_numbers: { $exists: true, $not: { $in: [[], null] } } } },
        { $unwind: "$go_numbers" },
        { $group: { _id: "$go_numbers", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ])
      .toArray()

    // Top InterPro domains
    const topInterproDomains = await collection
      .aggregate([
        { $match: { interpro_list: { $exists: true, $not: { $in: [[], null] } } } },
        { $unwind: "$interpro_list" },
        { $group: { _id: "$interpro_list", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ])
      .toArray()

    return NextResponse.json({
      totalProteins,
      annotatedProteins: {
        count: annotatedCount,
        percentage: totalProteins > 0 ? (annotatedCount / totalProteins) * 100 : 0,
      },
      topEcNumbers,
      topGoNumbers,
      topInterproDomains,
    })
  } catch (error) {
    console.error("MongoDB statistics error:", error)
    return NextResponse.json({ error: "Failed to fetch MongoDB statistics" }, { status: 500 })
  } finally {
    await client.close()
  }
}
