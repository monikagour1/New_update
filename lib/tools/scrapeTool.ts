import fetch from "node-fetch";
import { tool } from "langchain";
import * as z from "zod";

/**
 * scrapeURL Tool
 * --------------
 * Fetches raw HTML from a given URL.
 * Returns:
 * { html: string } on success
 * { error: true, message: string } on failure
 */

export const scrapeURL = tool(
  async ({ url }: { url: string }) => {
    try {
      const response = await fetch(url, {
        method: "GET",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"
        }
      });

      if (!response.ok) {
        return {
          error: true,
          status: response.status,
          message: `Failed to fetch page: ${response.statusText}`
        };
      }

      const html = await response.text();

      return { html };
    } catch (err: any) {
      return {
        error: true,
        message: "Error fetching URL",
        detail: String(err)
      };
    }
  },
  {
    name: "scrapeURL",
    description: "Fetch raw HTML content from a given webpage URL",
    schema: z.object({
      url: z.string().url().describe("The webpage URL to fetch")
    })
  }
);
