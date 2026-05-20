#!/usr/bin/env node
// Extract technical key terms from base resume, tailored resumes (data/), and JDs (jds/).
// Outputs TECH_TERMS.json and TECH_TERMS.md with very fine-grained categorization.

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BASE = path.join(ROOT, 'base_resume.json');
const DATA_DIRS = [
  path.join(ROOT, 'data'),
  path.join(__dirname, 'data'),
];
const JDS_DIRS = [
  path.join(ROOT, 'jds'),
  path.join(__dirname, 'jds'),
];
const OUT_JSON = path.join(ROOT, 'TECH_TERMS.json');
const OUT_MD = path.join(ROOT, 'TECH_TERMS.md');

// Very fine-grained taxonomy: { CategoryName: [aliases...] }
// Each alias is a regex-safe substring (case-insensitive). First alias is the canonical display term.
const TAXONOMY = require('./taxonomy.cjs');

function readText(file) {
  if (file.endsWith('.json')) {
    const j = JSON.parse(fs.readFileSync(file, 'utf8'));
    return JSON.stringify(j); // flatten everything
  }
  return fs.readFileSync(file, 'utf8');
}

function gatherSources() {
  const sources = [];
  const seen = new Set();
  sources.push({ name: 'base_resume.json', text: readText(BASE), kind: 'base' });
  for (const dir of DATA_DIRS) {
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json'))) {
      const key = `resume:${f}`;
      if (seen.has(key)) continue;
      seen.add(key);
      sources.push({ name: f, text: readText(path.join(dir, f)), kind: 'resume' });
    }
  }
  for (const dir of JDS_DIRS) {
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json'))) {
      const key = `jd:${f}`;
      if (seen.has(key)) continue;
      seen.add(key);
      sources.push({ name: f, text: readText(path.join(dir, f)), kind: 'jd' });
    }
  }
  return sources;
}

function escapeRegex(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

function buildMatcher(aliases) {
  // word-boundary-ish match; allow spaces/hyphens
  const parts = aliases.map(a => escapeRegex(a));
  return new RegExp(`(?<![A-Za-z0-9])(?:${parts.join('|')})(?![A-Za-z0-9])`, 'i');
}

function main() {
  const sources = gatherSources();
  const result = {}; // category -> { canonical: { count, sources: {base, resume, jd} } }

  for (const [category, terms] of Object.entries(TAXONOMY)) {
    result[category] = {};
    for (const [canonical, aliases] of Object.entries(terms)) {
      const re = buildMatcher(aliases);
      const stat = { count: 0, in_base: false, in_resume_count: 0, in_jd_count: 0 };
      for (const src of sources) {
        if (re.test(src.text)) {
          stat.count++;
          if (src.kind === 'base') stat.in_base = true;
          if (src.kind === 'resume') stat.in_resume_count++;
          if (src.kind === 'jd') stat.in_jd_count++;
        }
      }
      if (stat.count > 0) result[category][canonical] = stat;
    }
    if (Object.keys(result[category]).length === 0) delete result[category];
  }

  // Stats
  const totalSources = sources.length;
  const totalTerms = Object.values(result).reduce((a, c) => a + Object.keys(c).length, 0);

  fs.writeFileSync(OUT_JSON, JSON.stringify({
    generated_at: new Date().toISOString(),
    sources: {
      base: 1,
      resumes: sources.filter(s => s.kind === 'resume').length,
      jds: sources.filter(s => s.kind === 'jd').length,
      total: totalSources,
    },
    total_categories: Object.keys(result).length,
    total_terms: totalTerms,
    categories: result,
  }, null, 2));

  // Markdown
  const lines = [];
  lines.push('# Technical Key Terms — Segregated');
  lines.push('');
  lines.push(`_Generated ${new Date().toISOString()}_`);
  lines.push('');
  lines.push(`**Sources scanned:** 1 base resume + ${sources.filter(s => s.kind === 'resume').length} tailored resumes + ${sources.filter(s => s.kind === 'jd').length} raw JDs = **${totalSources} files**`);
  lines.push('');
  lines.push(`**Total categories:** ${Object.keys(result).length}  |  **Total unique technical terms:** ${totalTerms}`);
  lines.push('');
  lines.push('Legend: `B` = appears in base resume, `R(n)` = appears in n tailored resumes, `J(n)` = appears in n JDs');
  lines.push('');
  lines.push('---');
  lines.push('');

  for (const [category, terms] of Object.entries(result)) {
    lines.push(`## ${category}`);
    lines.push('');
    const sorted = Object.entries(terms).sort((a, b) => b[1].count - a[1].count);
    for (const [canonical, stat] of sorted) {
      const flags = [];
      if (stat.in_base) flags.push('B');
      if (stat.in_resume_count) flags.push(`R(${stat.in_resume_count})`);
      if (stat.in_jd_count) flags.push(`J(${stat.in_jd_count})`);
      lines.push(`- **${canonical}** — ${flags.join(' ')}`);
    }
    lines.push('');
  }

  fs.writeFileSync(OUT_MD, lines.join('\n'));

  console.log(`Wrote ${OUT_JSON}`);
  console.log(`Wrote ${OUT_MD}`);
  console.log(`Categories: ${Object.keys(result).length}, Terms: ${totalTerms}, Sources: ${totalSources}`);
}

main();
