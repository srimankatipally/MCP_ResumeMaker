#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

import { scrapeJob, filterJob } from "./lib/scraper.js";
import { validateResume } from "./lib/validator.js";
import { buildDocx } from "./lib/builder.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// All paths relative to this project directory
const BASE_PATH = path.join(__dirname, "base_resume.json");
const RULES_PATH = path.join(__dirname, "rules.md");
const JDS_DIR = path.join(__dirname, "jds");
const DATA_DIR = path.join(__dirname, "data");
const RESUMES_DIR = path.join(__dirname, "resumes");

for (const dir of [JDS_DIR, DATA_DIR, RESUMES_DIR]) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

// ── Helpers ─────────────────────────────────────────────────────
const SLUG_NOISE = new Set([
  "job", "application", "for", "the", "a", "an", "at", "in", "of", "and",
  "to", "back", "jobs", "apply", "now", "click", "here", "this", "view",
  "posting", "position", "opening", "career", "careers", "opportunity",
]);

function deriveSlug(title, text) {
  const raw = title || "";
  const cleaned = raw
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .split(/\s+/)
    .filter((w) => w && !SLUG_NOISE.has(w.toLowerCase()))
    .slice(0, 8)
    .join("_");
  if (cleaned && cleaned.split("_").length >= 2) return cleaned;

  const companyMatch = (text || "").match(/(?:About|at|@)\s+([A-Z][A-Za-z&.\s]{2,30}?)[\s,.\n]/);
  const roleMatch = (text || "").match(/(?:Senior|Lead|Staff|Principal|Jr|Junior)?\s*(?:Network|Cloud|Security|Systems|DevOps|Infrastructure)\s+Engineer[^\n]*/i);
  if (companyMatch && roleMatch) {
    const co = companyMatch[1].trim().replace(/\s+/g, "_");
    const role = roleMatch[0].trim().replace(/[^a-zA-Z0-9\s]/g, "").split(/\s+/).filter((w) => !SLUG_NOISE.has(w.toLowerCase())).slice(0, 5).join("_");
    return `${co}_${role}`;
  }
  if (companyMatch) return companyMatch[1].trim().replace(/\s+/g, "_") + "_Resume";
  return cleaned || "Company_Resume";
}

function getContactName() {
  try {
    const base = JSON.parse(fs.readFileSync(BASE_PATH, "utf-8"));
    return (base.Contact?.Name || "").replace(/\s+/g, "_");
  } catch { return "Resume"; }
}

function docxFilename(slug) {
  const name = getContactName();
  return name ? `${name}_${slug}.docx` : `${slug}.docx`;
}

function resolvePath(userPath, defaultDir, filename) {
  if (userPath) return path.isAbsolute(userPath) ? userPath : path.resolve(userPath);
  return path.join(defaultDir, filename);
}

// ── Server ──────────────────────────────────────────────────────
const server = new McpServer({
  name: "mcp-resumemaker",
  version: "2.0.0",
  description: "Independent MCP server — scrape JDs, tailor resumes, validate, build DOCX. Works with any agent.",
});

// ═════════════════════════════════════════════════════════════════
//  get_jd — unified: URL, pasted text, or file path
// ═════════════════════════════════════════════════════════════════
server.tool(
  "get_jd",
  "Get a job description from a URL, pasted text, or a file. Returns JD content, slug, and output paths. Provide exactly one of: url, text, or file_path. Optionally provide a slug like 'CompanyName_Role' for cleaner filenames.",
  {
    url: z.string().url().optional().describe("Job posting URL to scrape"),
    text: z.string().optional().describe("Raw JD text (paste directly)"),
    file_path: z.string().optional().describe("Path to a saved JD file (JSON or plain text)"),
    slug: z.string().optional().describe("Override the auto-derived filename slug (e.g. 'Nscale_Senior_Network_Engineer'). If omitted, derived from JD title."),
    save_path: z.string().optional().describe("Custom path to save the JD (default: jds/<slug>.json)"),
  },
  async ({ url, text, file_path, slug: userSlug, save_path }) => {
    let jdText, title = "", source = "", filterResult = { pass: true, warnings: [] };

    try {
      if (url) {
        const scraped = await scrapeJob(url);
        jdText = scraped.markdown;
        title = scraped.title;
        source = scraped.source;
        filterResult = filterJob(title, jdText);
      } else if (text) {
        jdText = text;
        const titleMatch = text.match(/^(.+?)[\n\r]/);
        title = titleMatch ? titleMatch[1].trim().slice(0, 100) : "";
        filterResult = filterJob(title, jdText);
      } else if (file_path) {
        const resolved = path.isAbsolute(file_path) ? file_path : path.resolve(file_path);
        if (!fs.existsSync(resolved)) {
          return { content: [{ type: "text", text: JSON.stringify({ success: false, error: `File not found: ${file_path}` }) }], isError: true };
        }
        const raw = fs.readFileSync(resolved, "utf-8");
        try {
          const parsed = JSON.parse(raw);
          jdText = parsed.description || raw;
          title = parsed.title || "";
          source = parsed.source || "";
        } catch {
          jdText = raw;
        }
        filterResult = filterJob(title, jdText);
      } else {
        return { content: [{ type: "text", text: JSON.stringify({ success: false, error: "Provide one of: url, text, or file_path" }) }], isError: true };
      }

      const slug = userSlug || deriveSlug(title, jdText);
      const jdFile = resolvePath(save_path, JDS_DIR, `${slug}.json`);
      const record = { url: url || null, title, source, description: jdText, filter_passed: filterResult.pass, warnings: filterResult.warnings };
      fs.mkdirSync(path.dirname(jdFile), { recursive: true });
      fs.writeFileSync(jdFile, JSON.stringify(record, null, 2));

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            slug,
            title,
            source,
            filter_passed: filterResult.pass,
            warnings: filterResult.warnings,
            jd_file: jdFile,
            json_out: path.join(DATA_DIR, `${slug}.json`),
            docx_out: path.join(RESUMES_DIR, docxFilename(slug)),
            description: jdText,
          }, null, 2),
        }],
      };
    } catch (err) {
      return {
        content: [{ type: "text", text: JSON.stringify({ success: false, error: err.message, tip: "If URL fails, paste the JD text directly using the text parameter." }) }],
        isError: true,
      };
    }
  }
);

// ═════════════════════════════════════════════════════════════════
//  get_base_resume
// ═════════════════════════════════════════════════════════════════
server.tool(
  "get_base_resume",
  "Returns the bundled base_resume.json (source of truth) with a job summary showing bullet counts per position.",
  {},
  async () => {
    if (!fs.existsSync(BASE_PATH)) {
      return { content: [{ type: "text", text: JSON.stringify({ success: false, error: "base_resume.json not found. Use set_base_resume to provide one." }) }], isError: true };
    }
    const base = JSON.parse(fs.readFileSync(BASE_PATH, "utf-8"));
    const summary = (base.Professional_Experience || []).map((j) => ({
      company: j.Company, role: j.Role, location: j.Location, duration: j.Duration,
      bullet_count: (j.Responsibilities || []).length,
    }));
    return { content: [{ type: "text", text: JSON.stringify({ base_resume: base, job_summary: summary }, null, 2) }] };
  }
);

// ═════════════════════════════════════════════════════════════════
//  set_base_resume
// ═════════════════════════════════════════════════════════════════
server.tool(
  "set_base_resume",
  "Replace the bundled base resume with a new one. Pass the full resume JSON as a string. This becomes the new source of truth for validation.",
  { resume_json: z.string().describe("Full base resume JSON as a string") },
  async ({ resume_json }) => {
    try {
      const parsed = JSON.parse(resume_json);
      if (!parsed.Contact?.Name) {
        return { content: [{ type: "text", text: JSON.stringify({ success: false, error: "JSON must contain Contact.Name" }) }], isError: true };
      }
      fs.writeFileSync(BASE_PATH, JSON.stringify(parsed, null, 2));
      const jobs = (parsed.Professional_Experience || []).map((j) => `${j.Company} (${(j.Responsibilities || []).length} bullets)`);
      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            name: parsed.Contact.Name,
            jobs,
            message: "Base resume updated. All future validations and DOCX builds use this.",
          }, null, 2),
        }],
      };
    } catch (err) {
      return { content: [{ type: "text", text: JSON.stringify({ success: false, error: err.message }) }], isError: true };
    }
  }
);

// ═════════════════════════════════════════════════════════════════
//  get_tailoring_rules
// ═════════════════════════════════════════════════════════════════
server.tool(
  "get_tailoring_rules",
  "Returns the resume tailoring rules. Read these before creating any tailored resume.",
  {},
  async () => {
    if (!fs.existsSync(RULES_PATH)) {
      return { content: [{ type: "text", text: JSON.stringify({ success: false, error: "rules.md not found" }) }], isError: true };
    }
    return { content: [{ type: "text", text: fs.readFileSync(RULES_PATH, "utf-8") }] };
  }
);

// ═════════════════════════════════════════════════════════════════
//  save_tailored_resume
// ═════════════════════════════════════════════════════════════════
server.tool(
  "save_tailored_resume",
  "Save a tailored resume JSON. Writes to data/<slug>.json by default, or to a custom path.",
  {
    slug: z.string().describe("Filename slug (e.g. 'CrossCountry_Network_Security')"),
    resume_json: z.string().describe("Full tailored resume JSON as a string"),
    output_path: z.string().optional().describe("Custom output path (default: data/<slug>.json)"),
  },
  async ({ slug, resume_json, output_path }) => {
    try {
      const parsed = JSON.parse(resume_json);
      const outPath = resolvePath(output_path, DATA_DIR, `${slug}.json`);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, JSON.stringify(parsed, null, 2));
      return {
        content: [{
          type: "text",
          text: JSON.stringify({ success: true, file: outPath, next_step: "Run validate_resume to check before building DOCX." }, null, 2),
        }],
      };
    } catch (err) {
      return { content: [{ type: "text", text: JSON.stringify({ success: false, error: err.message }) }], isError: true };
    }
  }
);

// ═════════════════════════════════════════════════════════════════
//  validate_resume
// ═════════════════════════════════════════════════════════════════
server.tool(
  "validate_resume",
  "Validate a tailored resume JSON against the base resume. Checks identity, fabrication count (max 10), bullet count guardrails, and hedging phrases.",
  { json_path: z.string().describe("Path to tailored JSON file") },
  async ({ json_path }) => {
    const resolved = path.isAbsolute(json_path) ? json_path : path.resolve(json_path);
    const result = validateResume(resolved, BASE_PATH);
    return {
      content: [{
        type: "text",
        text: JSON.stringify({ success: true, passed: result.passed, output: result.output, details: result.details }, null, 2),
      }],
    };
  }
);

// ═════════════════════════════════════════════════════════════════
//  build_docx
// ═════════════════════════════════════════════════════════════════
server.tool(
  "build_docx",
  "Build a DOCX resume from a tailored JSON file. Should only be called after validate_resume passes. Output filename is derived from the base resume Contact.Name.",
  {
    json_path: z.string().describe("Path to tailored JSON file"),
    output_path: z.string().optional().describe("Custom DOCX output path (auto-derived if omitted)"),
  },
  async ({ json_path, output_path }) => {
    const resolvedJson = path.isAbsolute(json_path) ? json_path : path.resolve(json_path);
    if (!fs.existsSync(resolvedJson)) {
      return { content: [{ type: "text", text: JSON.stringify({ success: false, error: `File not found: ${json_path}` }) }], isError: true };
    }

    const slug = path.basename(json_path, ".json");
    const outDocx = resolvePath(output_path, RESUMES_DIR, docxFilename(slug));

    try {
      const { docxPath, size } = await buildDocx(resolvedJson, outDocx);
      return {
        content: [{ type: "text", text: JSON.stringify({ success: true, docx_path: docxPath, size_bytes: size }, null, 2) }],
      };
    } catch (err) {
      return { content: [{ type: "text", text: JSON.stringify({ success: false, error: err.message }) }], isError: true };
    }
  }
);

// ═════════════════════════════════════════════════════════════════
//  list_jds
// ═════════════════════════════════════════════════════════════════
server.tool(
  "list_jds",
  "List all saved job description files with titles and filter status.",
  {},
  async () => {
    if (!fs.existsSync(JDS_DIR)) return { content: [{ type: "text", text: JSON.stringify({ count: 0, jds: [] }) }] };
    const files = fs.readdirSync(JDS_DIR).filter((f) => f.endsWith(".json")).sort();
    const jds = files.map((f) => {
      try {
        const data = JSON.parse(fs.readFileSync(path.join(JDS_DIR, f), "utf-8"));
        return { file: path.join(JDS_DIR, f), title: data.title || "", url: data.url || "", filter_passed: data.filter_passed };
      } catch {
        return { file: path.join(JDS_DIR, f), title: "", url: "", filter_passed: null };
      }
    });
    return { content: [{ type: "text", text: JSON.stringify({ count: jds.length, jds }, null, 2) }] };
  }
);

// ═════════════════════════════════════════════════════════════════
//  list_resumes
// ═════════════════════════════════════════════════════════════════
server.tool(
  "list_resumes",
  "List all generated resume files — tailored JSONs and built DOCXs.",
  {},
  async () => {
    const jsons = fs.existsSync(DATA_DIR) ? fs.readdirSync(DATA_DIR).filter((f) => f.endsWith(".json")).sort() : [];
    const docxs = fs.existsSync(RESUMES_DIR) ? fs.readdirSync(RESUMES_DIR).filter((f) => f.endsWith(".docx")).sort() : [];

    const name = getContactName();
    const resumes = jsons.map((f) => {
      const slug = f.replace(".json", "");
      const docxName = name ? `${name}_${slug}.docx` : `${slug}.docx`;
      const hasDocx = docxs.includes(docxName);
      return { slug, json: path.join(DATA_DIR, f), docx: hasDocx ? path.join(RESUMES_DIR, docxName) : null };
    });

    return { content: [{ type: "text", text: JSON.stringify({ total_jsons: jsons.length, total_docx: docxs.length, resumes }, null, 2) }] };
  }
);

// ── Start ────────────────────────────────────────────────────────
const transport = new StdioServerTransport();
await server.connect(transport);
