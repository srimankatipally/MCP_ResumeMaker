# MCP ResumeMaker

Fully independent MCP server for resume tailoring. Scrape job descriptions, validate tailored resumes, and build DOCX files. Works with any MCP-compatible agent (Codex CLI, Claude, Cursor, etc.).

## Quick Start (after cloning)

```bash
git clone <repo-url>
cd MCP_ResumeMaker
npm ci                       # exact deps from package-lock.json
cp .env.example .env         # then edit .env and add your Firecrawl API key
node index.js                # starts the MCP stdio server
```

Requires **Node.js 20+**. Get a Firecrawl API key at <https://firecrawl.dev>.

The `postinstall` script auto-creates `jds/`, `data/`, and `resumes/` directories. They are gitignored — every clone starts with empty output folders, which is intentional (your tailored resumes and scraped JDs are personal and stay local).

## Setup

```bash
cd MCP_ResumeMaker
npm install
```

That's it. The server ships with a bundled `base_resume.json` and `rules.md`. No external dependencies.

## Register with an Agent

### Codex CLI
```bash
codex mcp add resumemaker -- node /path/to/MCP_ResumeMaker/index.js
```

### Claude Desktop (claude_desktop_config.json)
```json
{
  "mcpServers": {
    "resumemaker": {
      "command": "node",
      "args": ["/path/to/MCP_ResumeMaker/index.js"]
    }
  }
}
```

### Any MCP Client (stdio)
```bash
node /path/to/MCP_ResumeMaker/index.js
```
Communicates via JSON-RPC over stdin/stdout.

## Tools

| Tool | Input | Output |
|---|---|---|
| `get_jd` | `{url?}` or `{text?}` or `{file_path?}` | JD content, slug, output paths, filter result |
| `get_base_resume` | `{}` | Full base resume + job summary with bullet counts |
| `set_base_resume` | `{resume_json}` | Replace bundled base resume (for new users) |
| `get_tailoring_rules` | `{}` | Tailoring rules from rules.md |
| `save_tailored_resume` | `{slug, resume_json, output_path?}` | Save JSON to data/ or custom path |
| `validate_resume` | `{json_path}` | Validation: identity, fabrication, hedging, counts |
| `build_docx` | `{json_path, output_path?}` | Build DOCX (filename from Contact.Name) |
| `list_jds` | `{}` | List saved JDs |
| `list_resumes` | `{}` | List JSONs + DOCXs |

## Agent Workflow

```
1. get_tailoring_rules()                 → read rules
2. get_jd({url: "..."})                  → scrape JD (or {text: "..."} to paste)
3. get_base_resume()                     → read base resume
4. [Agent tailors the resume JSON]       → the AI step
5. save_tailored_resume({slug, json})    → write to data/
6. validate_resume({json_path})          → must PASS
7. build_docx({json_path})              → generate DOCX
```

## Storage

All data is stored inside the MCP_ResumeMaker directory by default:

| Directory | Contents |
|---|---|
| `jds/` | Saved job descriptions |
| `data/` | Tailored resume JSONs |
| `resumes/` | Built DOCX files |

Every write tool accepts an optional `output_path` to store files elsewhere.

## Bring Your Own Resume

The server ships with a default base resume. To use your own:

```
Agent: call set_base_resume with your resume JSON
```

This overwrites `base_resume.json` and all future operations use it.

## Project Structure

```
MCP_ResumeMaker/
  index.js           ← MCP stdio server (9 tools)
  base_resume.json   ← Bundled base resume (replaceable)
  rules.md           ← Embedded tailoring rules
  package.json       ← Dependencies
  README.md          ← This file
  lib/
    scraper.js       ← Firecrawl API + JD filter
    validator.js     ← Resume validation logic
    builder.js       ← JSON → DOCX builder
    docx-helpers.js  ← DOCX formatting
  jds/               ← Default JD storage
  data/              ← Default tailored JSON storage
  resumes/           ← Default DOCX output
```

Zero external dependencies. Fully portable.
