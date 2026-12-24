import { open } from 'node:fs/promises';

interface FileKind {
  mime: string;
  family: 'DOCUMENT' | 'VIDEO';
  matches: (head: Buffer) => boolean;
}
const startsWith = (...bytes: number[]) => (head: Buffer) => bytes.every((byte, index) => head[index] === byte);
const zip = startsWith(0x50, 0x4b, 0x03, 0x04);
const isoMedia = (head: Buffer) => head.subarray(4, 8).toString('latin1') === 'ftyp';
const office = 'application/vnd.openxmlformats-officedocument.';

/** The only files the platform accepts. The extension chooses the kind and the first bytes must agree. */
const KINDS: Record<string, FileKind> = {
  '.pdf': { mime: 'application/pdf', family: 'DOCUMENT', matches: (head) => head.subarray(0, 5).toString('latin1') === '%PDF-' },
  '.docx': { mime: `${office}wordprocessingml.document`, family: 'DOCUMENT', matches: zip },
  '.pptx': { mime: `${office}presentationml.presentation`, family: 'DOCUMENT', matches: zip },
  '.xlsx': { mime: `${office}spreadsheetml.sheet`, family: 'DOCUMENT', matches: zip },
  '.png': { mime: 'image/png', family: 'DOCUMENT', matches: startsWith(0x89, 0x50, 0x4e, 0x47) },
  '.jpg': { mime: 'image/jpeg', family: 'DOCUMENT', matches: startsWith(0xff, 0xd8, 0xff) },
  '.jpeg': { mime: 'image/jpeg', family: 'DOCUMENT', matches: startsWith(0xff, 0xd8, 0xff) },
  '.mp4': { mime: 'video/mp4', family: 'VIDEO', matches: isoMedia },
  '.webm': { mime: 'video/webm', family: 'VIDEO', matches: startsWith(0x1a, 0x45, 0xdf, 0xa3) },
};

export const kindOf = (extension: string): FileKind | undefined => KINDS[extension.toLowerCase()];

export async function contentMatches(path: string, kind: FileKind): Promise<boolean> {
  const file = await open(path, 'r');
  try {
    const { buffer, bytesRead } = await file.read(Buffer.alloc(16), 0, 16, 0);
    return kind.matches(buffer.subarray(0, bytesRead));
  } finally {
    await file.close();
  }
}
