import fs from "fs";
import path from "path";

const MAX_FABRICATED = 10;
const SIMILARITY_THRESHOLD = 0.30;
const BULLET_TOLERANCE = 3;
const MIN_BULLETS = 5;

const HEDGING_PHRASES = [
  "awareness", "familiarity", "exposure to", "some experience with",
  "basic knowledge of", "limited experience", "assisted with learning",
  "beginner-level", "beginner level",
];

function tokenize(text) {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, "").split(/\s+/).filter(Boolean);
}

function jaccardSimilarity(a, b) {
  const setA = new Set(tokenize(a));
  const setB = new Set(tokenize(b));
  const intersection = new Set([...setA].filter((x) => setB.has(x)));
  const union = new Set([...setA, ...setB]);
  if (union.size === 0) return 0;
  return intersection.size / union.size;
}

function findBestMatch(bullet, baseBullets) {
  let bestScore = 0;
  let bestMatch = null;
  for (const baseBullet of baseBullets) {
    const score = jaccardSimilarity(bullet, baseBullet);
    if (score > bestScore) {
      bestScore = score;
      bestMatch = baseBullet;
    }
  }
  return { score: bestScore, match: bestMatch };
}

function checkHedging(text) {
  const lower = text.toLowerCase();
  return HEDGING_PHRASES.filter((phrase) => lower.includes(phrase));
}

/**
 * Validate a tailored resume JSON against the base resume.
 * Returns { passed, output, details } — no process.exit, no console.log.
 */
export function validateResume(tailoredPath, basePath) {
  if (!fs.existsSync(tailoredPath)) {
    return { passed: false, output: `File not found: ${tailoredPath}`, details: {} };
  }
  if (!fs.existsSync(basePath)) {
    return { passed: false, output: `Base resume not found: ${basePath}`, details: {} };
  }

  const tailored = JSON.parse(fs.readFileSync(tailoredPath, "utf-8"));
  const base = JSON.parse(fs.readFileSync(basePath, "utf-8"));

  const lines = [];
  let totalFabricated = 0;
  let overallPass = true;

  lines.push("=== RESUME VALIDATION ===");
  lines.push(`File: ${path.basename(tailoredPath)}\n`);

  const baseJobs = base.Professional_Experience || [];
  const tailoredJobs = tailored.Professional_Experience || [];

  // Identity check
  if (tailoredJobs.length !== baseJobs.length) {
    lines.push(`Identity:       FAIL (${tailoredJobs.length} jobs, expected ${baseJobs.length})`);
    overallPass = false;
  } else {
    const mismatches = [];
    const identityFields = ["Company", "Role", "Location", "Duration"];
    for (let i = 0; i < baseJobs.length; i++) {
      for (const field of identityFields) {
        if (tailoredJobs[i][field] !== baseJobs[i][field]) {
          mismatches.push(`${baseJobs[i].Company}.${field}: "${tailoredJobs[i][field]}" != "${baseJobs[i][field]}"`);
        }
      }
    }
    if (mismatches.length > 0) {
      lines.push("Identity:       FAIL");
      mismatches.forEach((m) => lines.push(`  - ${m}`));
      overallPass = false;
    } else {
      lines.push(`Identity:       PASS (${baseJobs.length}/${baseJobs.length} jobs match)`);
    }
  }

  // Per-job bullet analysis
  lines.push("");
  const jobDetails = [];
  for (let i = 0; i < baseJobs.length && i < tailoredJobs.length; i++) {
    const company = baseJobs[i].Company;
    const baseBullets = baseJobs[i].Responsibilities || [];
    const tailoredBullets = tailoredJobs[i].Responsibilities || [];
    const baseCount = baseBullets.length;
    const tailoredCount = tailoredBullets.length;

    let jobFabricated = 0;
    const fabricatedList = [];

    for (const bullet of tailoredBullets) {
      const { score } = findBestMatch(bullet, baseBullets);
      if (score < SIMILARITY_THRESHOLD) {
        jobFabricated++;
        fabricatedList.push({ bullet, score });
      }
    }

    totalFabricated += jobFabricated;

    const countDiff = Math.abs(tailoredCount - baseCount);
    const countOk = countDiff <= BULLET_TOLERANCE && tailoredCount >= MIN_BULLETS;
    const countStatus = countOk ? "" : " *** COUNT VIOLATION";

    const label = company.padEnd(35);
    lines.push(`${label} ${String(tailoredCount).padStart(2)} bullets (base: ${baseCount}) — ${jobFabricated} likely fabricated${countStatus}`);

    for (const f of fabricatedList) {
      const preview = f.bullet.length > 90 ? f.bullet.slice(0, 90) + "..." : f.bullet;
      lines.push(`  [FAB ${(f.score * 100).toFixed(0)}%] ${preview}`);
    }

    if (!countOk) overallPass = false;

    jobDetails.push({ company, baseCount, tailoredCount, fabricated: jobFabricated, countOk });
  }

  const fabPass = totalFabricated <= MAX_FABRICATED;
  lines.push(`\nFabricated:     ${totalFabricated}/${MAX_FABRICATED} max — ${fabPass ? "PASS" : "FAIL"}`);
  if (!fabPass) overallPass = false;

  const allText = JSON.stringify(tailored);
  const hedgingFound = checkHedging(allText);
  const hedgePass = hedgingFound.length === 0;
  lines.push(`Hedging:        ${hedgingFound.length} banned phrases — ${hedgePass ? "PASS" : "FAIL"}`);
  if (!hedgePass) {
    hedgingFound.forEach((h) => lines.push(`  - Found: "${h}"`));
    overallPass = false;
  }

  lines.push(`\nRESULT:         ${overallPass ? "PASS" : "FAIL"}`);

  return {
    passed: overallPass,
    output: lines.join("\n"),
    details: { totalFabricated, hedgingFound, jobDetails },
  };
}
