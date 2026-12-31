import PDFDocument from 'pdfkit';

const NAVY = '#0A1C40';
const BRAND = '#2558C9';
const MUTED = '#566178';
const LINE = '#E0E5EF';
const LEFT = 50;

export interface PdfTable {
  headers: string[];
  /** Relative widths. */
  widths: number[];
  rows: (string | number | null)[][];
}

/** The built-in PDF fonts cover Latin-1. Anything else is replaced so it cannot print as garbage. */
const printable = (value: string) =>
  value.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—−]/g, '-').replace(/[^\u0000-\u00ff]/g, '?');

/** A4 documents with one look, used for student reports, school reports and receipts. */
export class PdfBuilder {
  private readonly doc = new PDFDocument({ size: 'A4', margin: LEFT, bufferPages: true });
  private readonly width = this.doc.page.width - 2 * LEFT;

  constructor(title: string, subtitle: string) {
    this.doc.info.Title = printable(title);
    this.doc.rect(0, 0, this.doc.page.width, 8).fill(BRAND);
    this.doc.fillColor(BRAND).font('Helvetica-Bold').fontSize(10).text('EduAI Tanzania', LEFT, 34);
    this.doc.fillColor(NAVY).fontSize(20).text(printable(title), LEFT, 52);
    this.doc.fillColor(MUTED).font('Helvetica').fontSize(10).text(printable(subtitle));
    this.doc.moveDown(1);
  }

  heading(text: string): this {
    this.space(60);
    this.doc.moveDown(0.8).fillColor(NAVY).font('Helvetica-Bold').fontSize(13).text(printable(text), LEFT).moveDown(0.4);
    return this;
  }

  text(text: string): this {
    this.doc.fillColor(NAVY).font('Helvetica').fontSize(10).text(printable(text), LEFT, undefined, { width: this.width, lineGap: 2 }).moveDown(0.4);
    return this;
  }

  notice(text: string): this {
    const y = this.doc.y;
    const height = this.doc.font('Helvetica-Bold').fontSize(10).heightOfString(printable(text), { width: this.width - 24 }) + 16;
    this.doc.rect(LEFT, y, this.width, height).fill('#FDF3D8');
    this.doc.fillColor('#6F4A00').text(printable(text), LEFT + 12, y + 8, { width: this.width - 24 });
    this.doc.x = LEFT;
    this.doc.y = y + height + 10;
    return this;
  }

  facts(pairs: [string, string][]): this {
    for (const [label, value] of pairs) {
      const y = this.doc.y;
      this.doc.fillColor(MUTED).font('Helvetica').fontSize(10).text(printable(label), LEFT, y, { width: 170 });
      this.doc.fillColor(NAVY).font('Helvetica-Bold').text(printable(value), LEFT + 175, y, { width: this.width - 175 });
      this.doc.moveDown(0.35);
    }
    return this;
  }

  table({ headers, widths, rows }: PdfTable): this {
    const unit = this.width / widths.reduce((a, b) => a + b, 0);
    const line = (cells: (string | number | null)[], bold: boolean) => {
      this.doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9);
      const texts = cells.map((c) => printable(c === null ? '-' : String(c)));
      const height = Math.max(...texts.map((t, i) => this.doc.heightOfString(t, { width: widths[i]! * unit - 8 }))) + 10;
      this.space(height);
      const y = this.doc.y;
      let x = LEFT;
      texts.forEach((t, i) => {
        this.doc.fillColor(bold ? MUTED : NAVY).text(t, x, y + 5, { width: widths[i]! * unit - 8 });
        x += widths[i]! * unit;
      });
      this.doc.moveTo(LEFT, y + height).lineTo(LEFT + this.width, y + height).lineWidth(0.6).strokeColor(LINE).stroke();
      this.doc.x = LEFT;
      this.doc.y = y + height;
    };
    line(headers, true);
    rows.forEach((row) => line(row, false));
    this.doc.moveDown(0.6);
    return this;
  }

  private space(needed: number): void {
    if (this.doc.y + needed > this.doc.page.height - LEFT - 20) this.doc.addPage();
  }

  finish(footer: string): Promise<Buffer> {
    const { count } = this.doc.bufferedPageRange();
    for (let page = 0; page < count; page += 1) {
      this.doc.switchToPage(page);
      // Writing below the bottom margin would otherwise add a new page.
      this.doc.page.margins.bottom = 0;
      this.doc.fillColor(MUTED).font('Helvetica').fontSize(8).text(printable(`${footer}    ${page + 1}/${count}`), LEFT, this.doc.page.height - 36, { width: this.width, lineBreak: false });
    }
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      this.doc.on('data', (chunk: Buffer) => chunks.push(chunk)).on('end', () => resolve(Buffer.concat(chunks))).on('error', reject);
      this.doc.end();
    });
  }
}
