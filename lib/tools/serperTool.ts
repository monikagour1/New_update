import fetch from "node-fetch";
import { tool } from "langchain";
import * as z from "zod";

/**
 * Serper Search Tool
 * ------------------
 * This tool performs a Google search using the Serper.dev API.
 * It returns structured JSON results (organic search results).
 */

export const serperSearch = tool(
  async ({ query }: { query: string }) => {
    const apiKey = process.env.SERPER_API_KEY;
    if (!apiKey) {
      throw new Error("SERPER_API_KEY missing. Please add it in your .env file.");
    }

    try {
      const response = await fetch("https://google.serper.dev/search", {
        method: "POST",
        headers: {
          "X-API-KEY": apiKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ q: query })
      });

      if (!response.ok) {
        return {
          error: true,
          status: response.status,
          message: "Serper API returned non-OK response"
        };
      }

      const data = await response.json();
      return data;
    } catch (err: any) {
      return {
        error: true,
        message: "Serper API call failed",
        detail: String(err)
      };
    }
  },
  {
    name: "serperSearch",
    description: "Perform Google search using Serper.dev API",
    schema: z.object({
      query: z.string().describe("Google search query")
    })
  }
);
