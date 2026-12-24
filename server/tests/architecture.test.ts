import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/** The arrows of the overview package diagram ("PK Overview"). `persistence` is allowed everywhere it is drawn. */
const ALLOWED: Record<string, string[]> = {
  usermanagement: [],
  learning: ['aiengine'],
  course: ['aiengine', 'notification'],
  monitoring: ['notification'],
  subscription: ['notification'],
  aiengine: [],
  notification: [],
};
const PRESENTATION_MAY_USE = ['usermanagement', 'learning', 'course', 'monitoring', 'subscription', 'notification'];
const src = path.resolve(import.meta.dirname, '../src');

const files = (folder: string): string[] =>
  readdirSync(folder).flatMap((name) => {
    const full = path.join(folder, name);
    return statSync(full).isDirectory() ? files(full) : full.endsWith('.ts') ? [full] : [];
  });

const usedPackages = (file: string): string[] =>
  [...readFileSync(file, 'utf8').matchAll(/from '(\.[^']+)'/g)]
    .map((match) => path.relative(path.join(src, 'services'), path.resolve(path.dirname(file), match[1]!)).split(path.sep)[0]!)
    .filter((name) => name in ALLOWED);

describe('package diagram', () => {
  it.each(Object.keys(ALLOWED))('%s only uses the packages the diagram allows', (name) => {
    const used = new Set(files(path.join(src, 'services', name)).flatMap(usedPackages));
    used.delete(name);
    expect([...used].filter((other) => !ALLOWED[name]!.includes(other))).toEqual([]);
  });

  it('controllers reach the AI engine only through learning and course', () => {
    const used = new Set(files(path.join(src, 'controllers')).flatMap(usedPackages));
    expect([...used].filter((other) => !PRESENTATION_MAY_USE.includes(other))).toEqual([]);
  });

  it('services know nothing about HTTP', () => {
    const offenders = files(path.join(src, 'services')).filter((file) => /from 'express'|controllers\//.test(readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
