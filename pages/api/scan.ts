import type { NextApiRequest, NextApiResponse } from "next";
import { DirectoryInput } from "../../utils/types";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Only POST allowed" });
  }

  const payload = req.body as DirectoryInput;

  if (!payload) {
    return res.status(400).json({ error: "Missing request body" });
  }

  try {
    // Lazy import to avoid module loading errors at startup
    const { auditAll } = await import("../../lib/agent");
    const results = await auditAll(payload);

    console.log("\n================= NAP AUDIT RESULT =================\n");
    console.dir(results, { depth: null });
    console.log("\n====================================================\n");

    return res.status(200).json({
      status: "ok",
      results: results
    });
  } catch (err: any) {
    console.error("API ERROR:", err);
    console.error("Error stack:", err?.stack);

    return res.status(500).json({
      error: "Internal server error",
      message: err?.message || String(err),
      ...(process.env.NODE_ENV === "development" && { stack: err?.stack })
    });
  }
}
