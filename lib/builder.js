import fs from "fs";
import path from "path";
import { Document, Packer } from "docx";
import {
  getBulletNumbering, getPageProperties,
  contactHeader, sectionHeading, summaryParagraph,
  bulletItem, skillLine, jobHeader, jobSubHeader,
} from "./docx-helpers.js";

/**
 * Build a DOCX resume from a tailored JSON file.
 * Returns { docxPath, size } on success.
 */
export async function buildDocx(jsonPath, outputPath) {
  const raw = fs.readFileSync(jsonPath, "utf-8");
  const data = JSON.parse(raw);

  if (!data.Contact || !data.Contact.Name) {
    throw new Error("JSON must contain Contact.Name at minimum.");
  }

  const children = [];

  children.push(...contactHeader(data.Contact.Name, data.Contact.Phone || "", data.Contact.Email || ""));

  if (data.Professional_Summary) {
    children.push(sectionHeading("Professional Summary"));
    children.push(summaryParagraph(data.Professional_Summary));
  }

  if (data.Technical_Skills) {
    children.push(sectionHeading("Technical Skills"));
    for (const [category, skills] of Object.entries(data.Technical_Skills)) {
      const label = category.replace(/_/g, " ").replace(/ And /gi, " & ");
      const value = Array.isArray(skills) ? skills.join(", ") : skills;
      children.push(skillLine(label, value));
    }
  }

  if (data.Certifications && data.Certifications.length > 0) {
    children.push(sectionHeading("Certifications"));
    for (const cert of data.Certifications) {
      children.push(bulletItem(cert));
    }
  }

  if (data.Professional_Experience && data.Professional_Experience.length > 0) {
    children.push(sectionHeading("Professional Experience"));
    for (const job of data.Professional_Experience) {
      children.push(jobHeader(job.Company, job.Duration));
      children.push(jobSubHeader(job.Role, job.Location));
      if (job.Responsibilities) {
        for (const bullet of job.Responsibilities) {
          children.push(bulletItem(bullet));
        }
      }
    }
  }

  const doc = new Document({
    numbering: getBulletNumbering(),
    sections: [{ properties: getPageProperties(), children }],
  });

  const docxOut = outputPath || path.join(
    path.dirname(jsonPath),
    "..",
    "resumes",
    data.Contact.Name.replace(/\s+/g, "_") + "_Resume.docx"
  );

  const buffer = await Packer.toBuffer(doc);
  fs.mkdirSync(path.dirname(docxOut), { recursive: true });
  fs.writeFileSync(docxOut, buffer);

  return { docxPath: docxOut, size: buffer.length };
}
