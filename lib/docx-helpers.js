import {
  Paragraph, TextRun, AlignmentType, BorderStyle,
  TabStopType, TabStopPosition, LevelFormat,
} from "docx";

const PAGE_WIDTH = 12240;
const PAGE_HEIGHT = 15840;
const MARGIN = 1080;

const FONT = "Calibri";
const COLOR_DARK = "1F2937";
const COLOR_ACCENT = "1E40AF";
const COLOR_RULE = "D1D5DB";

const hrBorder = {
  bottom: { style: BorderStyle.SINGLE, size: 6, color: COLOR_RULE, space: 1 },
};

export function getBulletNumbering() {
  return {
    config: [{
      reference: "bullets",
      levels: [{
        level: 0,
        format: LevelFormat.BULLET,
        text: "\u2022",
        alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 720, hanging: 360 } } },
      }],
    }],
  };
}

export function getPageProperties() {
  return {
    page: {
      size: { width: PAGE_WIDTH, height: PAGE_HEIGHT },
      margin: { top: 720, right: MARGIN, bottom: 720, left: MARGIN },
    },
  };
}

export function contactHeader(name, phone, email) {
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 40 },
      children: [
        new TextRun({ text: name.toUpperCase(), bold: true, font: FONT, size: 32, color: COLOR_DARK }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 20 },
      children: [
        new TextRun({ text: `${phone}  |  ${email}`, font: FONT, size: 20, color: COLOR_DARK }),
      ],
    }),
  ];
}

export function sectionHeading(text) {
  return new Paragraph({
    spacing: { before: 200, after: 80 },
    border: hrBorder,
    children: [
      new TextRun({ text: text.toUpperCase(), bold: true, font: FONT, size: 22, color: COLOR_ACCENT }),
    ],
  });
}

export function summaryParagraph(text) {
  return new Paragraph({
    spacing: { before: 40, after: 60 },
    children: [
      new TextRun({ text, font: FONT, size: 20, color: COLOR_DARK }),
    ],
  });
}

export function bulletItem(text, level = 0) {
  return new Paragraph({
    numbering: { reference: "bullets", level },
    spacing: { before: 30, after: 30 },
    children: [new TextRun({ text, font: FONT, size: 20, color: COLOR_DARK })],
  });
}

export function skillLine(category, skills) {
  return new Paragraph({
    spacing: { before: 30, after: 30 },
    indent: { left: 360 },
    children: [
      new TextRun({ text: category + ": ", bold: true, font: FONT, size: 20, color: COLOR_DARK }),
      new TextRun({ text: skills, font: FONT, size: 20, color: COLOR_DARK }),
    ],
  });
}

export function jobHeader(company, duration) {
  return new Paragraph({
    spacing: { before: 180, after: 0 },
    tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
    children: [
      new TextRun({ text: company, bold: true, font: FONT, size: 21, color: COLOR_DARK }),
      new TextRun({ text: "\t" + duration, font: FONT, size: 20, color: COLOR_DARK }),
    ],
  });
}

export function jobSubHeader(role, location) {
  return new Paragraph({
    spacing: { before: 0, after: 60 },
    tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
    children: [
      new TextRun({ text: role, italics: true, font: FONT, size: 20, color: COLOR_DARK }),
      new TextRun({ text: "\t" + location, italics: true, font: FONT, size: 20, color: COLOR_DARK }),
    ],
  });
}
