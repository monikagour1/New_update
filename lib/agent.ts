import { ChatGroq } from "@langchain/groq";
import { serperSearch } from "./tools/serperTool";
import { scrapeURL } from "./tools/scrapeTool";
import { DirectoryInput, NAPAuditResultAI, NAPError } from "../utils/types";
import { createAgent } from "langchain";

// ---------------- SYSTEM PROMPT ----------------
const systemPrompt = `
You are LocalRankingsAI. Your job is:
1. Use serperSearch to find directory listings.
2. If found, scrape page using scrapeURL.
3. Extract {name, address, phone, website}.
4. Compare them with expected values.
5. Output NAP errors in JSON only.
`;

// ---------------- LAZY AGENT INITIALIZATION ----------------
let agentInstance: ReturnType<typeof createAgent> | null = null;

function getAgent() {
  if (!agentInstance) {
    // Check for required environment variables
    if (!process.env.GROQ_API_KEY) {
      throw new Error("GROQ_API_KEY is missing. Please add it to your .env file.");
    }

    const model = new ChatGroq({
      model: "openai/gpt-oss-120b",
      temperature: 0,
      maxTokens: undefined,
      maxRetries: 2,
      apiKey: process.env.GROQ_API_KEY
    });

    agentInstance = createAgent({
      model,
      tools: [serperSearch, scrapeURL],
      systemPrompt
    });
  }
  return agentInstance;
}

// ---------------- AUDIT ONE DIRECTORY ----------------
export async function auditDirectory(
  input: DirectoryInput,
  dir: any
): Promise<NAPAuditResultAI> {
  const query = `${input.businessName} site:${dir.platform_url}`;
  const search: any = await serperSearch.invoke({ query });

  let listingUrl: string | null = null;
  if (search?.organic?.length) {
    listingUrl = search.organic[0].link;
  }

  if (!listingUrl) {
    return {
      id: dir.id,
      platform_listing_url: null,
      errors: []
    };
  }

  // scrape
  const scraped: any = await scrapeURL.invoke({ url: listingUrl });
  if (scraped?.error) {
    return {
      id: dir.id,
      platform_listing_url: listingUrl,
      errors: [
        {
          field: "name",
          type: "missing",
          description: "Scrape failed",
          found_value: null,
          expected_value: input.businessName
        }
      ]
    };
  }

  const html = scraped.html.slice(0, 30000);

  // ------------ PARSE USING NEW .invoke() ------------
  const extractionPrompt = `
${systemPrompt}

Extract JSON:
{
  "name": string | null,
  "address": string | null,
  "phone": string | null,
  "website": string | null
}

HTML:
${html}
  `;

  try {
    const agent = getAgent();
    const extraction = await agent.invoke({
      messages: [
        { role: "user", content: extractionPrompt }
      ]
    });

    let extracted = {
      name: null,
      address: null,
      phone: null,
      website: null
    };

    try {
      // Extract the last AI message from the response
      const messages = (extraction as any).messages || [];
      const lastMessage = messages[messages.length - 1];
      const txt = lastMessage?.content || lastMessage?.text || String(lastMessage || "");
      const jsonStart = txt.indexOf("{");
      if (jsonStart >= 0) {
        extracted = JSON.parse(txt.slice(jsonStart));
      }
    } catch (err) {
      console.log("JSON parsing failed:", err);
    }

    // compare
    const errors: NAPError[] = [];

    function compare(field: any, expected: string, found: any) {
      if (!found) {
        errors.push({
          field,
          type: "missing",
          description: `${field} missing`,
          found_value: null,
          expected_value: expected
        });
        return;
      }

      if (field === "phone") {
        const clean = (v: string) => v.replace(/\D/g, "");
        if (clean(found) !== clean(expected)) {
          errors.push({
            field,
            type: "mismatch",
            description: "Phone mismatch",
            found_value: found,
            expected_value: expected
          });
        }
        return;
      }

      if (found.trim().toLowerCase() !== expected.trim().toLowerCase()) {
        errors.push({
          field,
          type: "mismatch",
          description: `${field} mismatch`,
          found_value: found,
          expected_value: expected
        });
      }
    }

    compare("name", input.businessName, extracted.name);
    compare("address", input.businessAddress, extracted.address);
    compare("phone", input.phoneNumber, extracted.phone);
    compare("website", input.website, extracted.website);

    return {
      id: dir.id,
      platform_listing_url: listingUrl,
      errors
    };
  } catch (err: any) {
    console.error("Agent invocation error:", err);
    return {
      id: dir.id,
      platform_listing_url: listingUrl,
      errors: [
        {
          field: "name",
          type: "missing",
          description: `Agent error: ${err.message || String(err)}`,
          found_value: null,
          expected_value: input.businessName
        }
      ]
    };
  }
}

// ---------------- AUDIT ALL DIRECTORIES ----------------
export async function auditAll(
  input: DirectoryInput
): Promise<NAPAuditResultAI[]> {
  const results: NAPAuditResultAI[] = [];

  for (const dir of input.directories) {
    try {
      const r = await auditDirectory(input, dir);
      results.push(r);
    } catch (err: any) {
      results.push({
        id: dir.id,
        platform_listing_url: null,
        errors: [
          {
            field: "name",
            type: "missing",
            description: `Agent error: ${err.message || err}`,
            found_value: null,
            expected_value: input.businessName
          }
        ]
      });
    }
  }

  return results;
}
