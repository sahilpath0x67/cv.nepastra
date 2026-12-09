import { BorderStyle, Document, ExternalHyperlink, Packer, Paragraph, TabStopType, TextRun } from 'docx';
import { resumeWords } from '../resume/headings';
import { displayUrl, hrefFor, lines, list, period, skillGroups } from '../resume/model';
import type { ResumeDoc } from '../resume/types';
import { fileBase, saveBlob } from './files';

/**
 * Single-column Word export, whatever the template. Deliberately plain: real
 * text, real bullets, no tables or text boxes, so job portals can extract the
 * text in order and the file stays easy to edit.
 */

const FONT: Record<ResumeDoc['design']['font'], string> = { serif: 'Georgia', sans: 'Calibri', figtree: 'Calibri', garamond: 'Garamond' };
/** Word treats Devanagari as a complex script and uses the `cs` font for it. Nirmala UI ships with Windows 8 and later; Word substitutes elsewhere. */
const DEVANAGARI_FONT = 'Nirmala UI';
const fontFor = (doc: ResumeDoc) => {
  const latin = FONT[doc.design.font];
  return { ascii: latin, hAnsi: latin, cs: DEVANAGARI_FONT, eastAsia: latin };
};
const SIZE: Record<ResumeDoc['design']['size'], number> = { sm: 19, md: 21, lg: 23 }; // half-points
const RIGHT_TAB = 10466; // A4 width minus margins, in twips

export async function downloadDocx(doc: ResumeDoc) {
  const font = fontFor(doc);
  const words = resumeWords(doc.design.lang);
  const base = SIZE[doc.design.size];
  const accent = doc.design.accent.replace('#', '').toUpperCase();
  const ink = '1F2328';
  const muted = '57606A';
  const p = doc.profile;

  const heading = (text: string) =>
    new Paragraph({
      spacing: { before: 240, after: 80 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: accent, space: 2 } },
      children: [new TextRun({ text: words.tag === 'en' ? text.toUpperCase() : text, bold: true, size: base - 2, color: accent, characterSpacing: 20 })],
    });

  const entryHead = (left: string, sub: string, right: string) => [
    new Paragraph({
      spacing: { before: 140, after: 0 },
      tabStops: [{ type: TabStopType.RIGHT, position: RIGHT_TAB }],
      keepNext: true,
      children: [
        new TextRun({ text: left, bold: true, size: base + 1, color: ink }),
        ...(right ? [new TextRun({ text: `\t${right}`, size: base - 2, color: muted })] : []),
      ],
    }),
    ...(sub ? [new Paragraph({ spacing: { after: 40 }, keepNext: true, children: [new TextRun({ text: sub, italics: true, size: base, color: muted })] })] : []),
  ];

  const bullet = (text: string) =>
    new Paragraph({ bullet: { level: 0 }, spacing: { after: 30 }, children: [new TextRun({ text, size: base, color: ink })] });

  const contact = [p.email, p.phone, p.location].filter(Boolean);
  const links = [p.linkedin, p.website].filter(Boolean);
  const children: Paragraph[] = [
    new Paragraph({ spacing: { after: 20 }, children: [new TextRun({ text: p.name || words.ghostName, bold: true, size: base * 2 + 8, color: ink })] }),
    ...(p.title ? [new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: p.title, size: base + 4, color: accent })] })] : []),
    new Paragraph({
      spacing: { after: 120 },
      children: [
        ...contact.flatMap((c, i) => [new TextRun({ text: (i ? '  ·  ' : '') + c, size: base - 2, color: muted })]),
        ...links.flatMap((l, i) => [
          new TextRun({ text: contact.length || i ? '  ·  ' : '', size: base - 2, color: muted }),
          new ExternalHyperlink({ link: hrefFor(l), children: [new TextRun({ text: displayUrl(l), size: base - 2, color: accent })] }),
        ]),
      ],
    }),
  ];

  if (p.summary.trim()) {
    children.push(heading(words.summary), new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: p.summary.trim(), size: base, color: ink })] }));
  }

  const jobs = doc.experience.filter(e => e.role || e.org);
  if (jobs.length) {
    children.push(heading(words.experience));
    for (const e of jobs) {
      children.push(...entryHead(e.role || e.org, [e.role ? e.org : '', e.location].filter(Boolean).join(', '), period(e.start, e.end)));
      lines(e.bullets).forEach(b => children.push(bullet(b)));
    }
  }

  const projects = doc.projects.filter(x => x.name);
  if (projects.length) {
    children.push(heading(words.projects));
    for (const x of projects) {
      children.push(...entryHead(x.name, displayUrl(x.link), ''));
      lines(x.bullets).forEach(b => children.push(bullet(b)));
    }
  }

  const schools = doc.education.filter(e => e.degree || e.school);
  if (schools.length) {
    children.push(heading(words.education));
    for (const e of schools) {
      children.push(...entryHead(e.degree || e.school, [e.degree ? e.school : '', e.location].filter(Boolean).join(', '), period(e.start, e.end)));
      lines(e.details).forEach(d => children.push(new Paragraph({ spacing: { after: 20 }, children: [new TextRun({ text: d, size: base - 1, color: muted })] })));
    }
  }

  const groups = skillGroups(doc.skills);
  if (groups.length) {
    children.push(heading(words.skills));
    for (const g of groups) {
      children.push(new Paragraph({
        spacing: { after: 40 },
        children: [
          ...(g.label ? [new TextRun({ text: `${g.label}: `, bold: true, size: base, color: ink })] : []),
          new TextRun({ text: g.items.join(', '), size: base, color: ink }),
        ],
      }));
    }
  }

  const certs = lines(doc.certifications);
  if (certs.length) {
    children.push(heading(words.certifications));
    certs.forEach(c => children.push(bullet(c)));
  }

  const extra: [string, string[]][] = [[words.languages, list(doc.languages)], [words.interests, list(doc.interests)]];
  for (const [title, items] of extra) {
    if (items.length) children.push(heading(title), new Paragraph({ children: [new TextRun({ text: items.join(', '), size: base, color: ink })] }));
  }

  const file = new Document({
    creator: p.name || 'NepAstra CV',
    title: `${p.name || 'Resume'}${p.title ? ` – ${p.title}` : ''}`,
    styles: { default: { document: { run: { font, size: base }, paragraph: { spacing: { line: 264 } } } } },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 720, bottom: 720, left: 720, right: 720 } } },
      children,
    }],
  });

  saveBlob(await Packer.toBlob(file), `${fileBase(doc)}.docx`);
}

/** Cover letter as a plain Word document. */
export async function downloadLetterDocx(doc: ResumeDoc, letter: string) {
  const font = fontFor(doc);
  const base = SIZE[doc.design.size] + 1;
  const p = doc.profile;
  const header = [p.name, [p.email, p.phone, p.location].filter(Boolean).join('  ·  ')].filter(Boolean);
  const file = new Document({
    creator: p.name || 'NepAstra CV',
    title: `Cover letter – ${p.name}`,
    styles: { default: { document: { run: { font, size: base }, paragraph: { spacing: { line: 288 } } } } },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
      children: [
        ...header.map((h, i) => new Paragraph({ spacing: { after: i === header.length - 1 ? 360 : 20 }, children: [new TextRun({ text: h, bold: i === 0, size: i === 0 ? base + 6 : base - 2 })] })),
        ...letter.split(/\n{2,}/).map(par => new Paragraph({
          spacing: { after: 200 },
          children: par.split('\n').map((line, i) => new TextRun({ text: line, break: i ? 1 : 0 })),
        })),
      ],
    }],
  });
  saveBlob(await Packer.toBlob(file), `${fileBase(doc, 'Cover_Letter')}.docx`);
}
