# Resume Tailoring Rules

These rules govern how a tailored resume is generated from the base resume and a job description.

## Skill Placement

| Section | Base skills | New JD skills |
|---|---|---|
| Professional Summary | Yes | Yes |
| Technical Skills | Yes | Yes |
| Professional Experience | Yes (reword) | Yes (weave in) |
| Certifications | Yes | Yes (add missing) |

## Rules

0. **Identity is sacred.** Company names, roles, locations, and dates must exactly match `base_resume.json`. Never modify base files.
1. **Base bullets are the foundation.** Start by copying ALL bullets from `base_resume.json` for each job. Reword existing bullets to weave in JD keywords (rewording is NOT fabrication). Then ADD new fabricated bullets only where base content cannot cover a JD requirement. **Max 10 fabricated bullets** across the entire resume. A bullet counts as "fabricated" if it has no corresponding bullet in `base_resume.json`.
2. **Every JD skill in at least one bullet.** No "Skills section only" coverage. Every JD technology/tool/keyword must appear in at least one Professional Experience bullet.
3. **Summary:** Single dense paragraph, top 2-5 JD keywords in first two sentences.
4. **Technical Skills:** Reorder to front-load JD tech. Add a dedicated category for the JD's primary domain if needed.
5. **Track all additions.** New skills not in base must appear in Before/After Skills Table.
6. **Certifications:** JD-required first, then preferred, then existing. Add JD certs the user doesn't have.
7. **Keep all jobs.** Never remove positions or shorten durations.
8. **No hedging.** Banned: "Awareness", "Familiarity", "Exposure to", "Some experience with", "Basic knowledge of", "Limited experience", "Assisted with learning", "Beginner-level." List confidently or don't list.
9. **Fix JD typos.** Use correct spelling always (e.g., "Arrista" → "Arista").
10. **Bullet count guardrails.** Each job's final bullet count must be within ±3 of its base count. Never reduce a job to fewer than 5 bullets.

## Pre-Delivery Checklist

- [ ] All positions present with exact names/titles/locations/dates from base
- [ ] `base_resume.json` not modified
- [ ] `validate_resume` tool returns PASS
- [ ] Each job's bullet count within ±3 of base count
- [ ] Summary has top 2-5 JD keywords in first two sentences
- [ ] Technical Skills reordered, all JD tech listed, dedicated category if needed
- [ ] Every JD skill appears in at least one experience bullet (not just Skills section)
- [ ] Fabricated bullets ≤ 10 total across all jobs
- [ ] Most JD-relevant bullets listed first per job
- [ ] JD-required certs listed first; missing certs added
- [ ] Zero banned hedging phrases in entire resume
- [ ] All tech spellings correct (no copied JD typos)
- [ ] 90-95% JD coverage achieved

## JSON Schema

```json
{
  "Contact": { "Name": "...", "Phone": "...", "Email": "..." },
  "Professional_Summary": "Single paragraph...",
  "Technical_Skills": { "Category_Name": "comma-separated skills" },
  "Certifications": ["Cert 1", "Cert 2"],
  "Professional_Experience": [
    {
      "Company": "...", "Role": "...", "Location": "...",
      "Duration": "Mon YYYY – Mon YYYY",
      "Responsibilities": ["Bullet 1", "Bullet 2"]
    }
  ]
}
```

- Keys use underscores; `_And_` → ` & ` in output
- Duration uses `–` (en-dash)
- Contact required; all other sections optional
