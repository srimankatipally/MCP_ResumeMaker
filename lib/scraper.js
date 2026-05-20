import "dotenv/config";

const FIRECRAWL_API_KEY = process.env.FIRECRAWL_API_KEY;
const FIRECRAWL_API_URL = "https://api.firecrawl.dev/v2/scrape";

const BAD_TITLE_WORDS = [
  "Staff", "Principal", "SWE", "Architect", "SME", "Subject Matter Expert",
  "Director", "VP", "Vice President", "Chief", "Head of",
];

const BAD_WORDS = [
  "US Citizen", "US Citizenship", "USA Citizen", "U.S. Citizen",
  "United States Citizen", "American Citizen", "must be a citizen",
  "citizenship required", "citizens only",
  ".NET", "Embedded Programming", "PHP", "Ruby", "CNC", "Internship",
];

const SPONSORSHIP_PHRASES = [
  "visa sponsorship", "without need for visa", "without visa sponsorship",
  "not sponsor", "does not provide sponsorship", "will not sponsor",
  "cannot sponsor", "no sponsorship", "sponsorship is not available",
  "legally authorized to work", "work authorization required",
  "authorized to work in the u.s", "authorized to work in the us",
  "permanent resident", "green card required",
];

const SECURITY_CLEARANCE_PHRASES = [
  "security clearance", "top secret", "ts/sci", "ts / sci",
  "secret clearance", "polygraph", "sci eligibility",
  "dod clearance", "active clearance", "clearance required",
  "clearance is required", "must have clearance",
  "obtain a clearance", "eligible for clearance",
  "public trust",
];

export async function scrapeJob(url) {
  if (!FIRECRAWL_API_KEY) {
    throw new Error(
      "FIRECRAWL_API_KEY is not set. Copy .env.example to .env and add your Firecrawl API key."
    );
  }
  const res = await fetch(FIRECRAWL_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${FIRECRAWL_API_KEY}`,
    },
    body: JSON.stringify({ url, formats: ["markdown"] }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Firecrawl API error ${res.status}: ${body}`);
  }

  const json = await res.json();
  if (!json.success) {
    throw new Error(`Firecrawl scrape failed: ${JSON.stringify(json)}`);
  }

  const markdown = json.data?.markdown || "";
  const title = json.data?.metadata?.title || "";
  const ogTitle = json.data?.metadata?.ogTitle || "";
  const source = json.data?.metadata?.ogSiteName || "";

  if (!markdown.trim()) {
    throw new Error("Firecrawl returned an empty job description");
  }

  return { markdown, title: ogTitle || title, source };
}

export function filterJob(title, description) {
  const warnings = [];
  const titleLower = (title || "").toLowerCase();
  const descLower = (description || "").toLowerCase();

  for (const word of BAD_TITLE_WORDS) {
    if (titleLower.includes(word.toLowerCase())) {
      warnings.push(`Title contains: "${word}"`);
    }
  }
  for (const word of BAD_WORDS) {
    if (descLower.includes(word.toLowerCase())) {
      warnings.push(`Description contains: "${word}"`);
    }
  }
  for (const phrase of SECURITY_CLEARANCE_PHRASES) {
    if (descLower.includes(phrase.toLowerCase())) {
      warnings.push(`Security clearance: "${phrase}"`);
    }
  }
  for (const phrase of SPONSORSHIP_PHRASES) {
    if (descLower.includes(phrase.toLowerCase())) {
      warnings.push(`Sponsorship/authorization: "${phrase}"`);
    }
  }

  return { pass: warnings.length === 0, warnings };
}
