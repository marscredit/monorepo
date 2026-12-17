import { latestSample } from "@/lib/block-sample"

export const dynamic = "force-dynamic"

export async function GET() {
  const headers = { "Cache-Control": "no-store" }
  try {
    const data = await latestSample()
    return Response.json({ ...data, now: Date.now() }, { headers })
  } catch {
    return Response.json({ error: "No verified sample available" }, { status: 503, headers })
  }
}
