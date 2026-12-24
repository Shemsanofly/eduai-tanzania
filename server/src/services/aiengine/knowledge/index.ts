import { humanities } from './humanities.js';
import { mathematics } from './mathematics.js';
import { sciences } from './sciences.js';
import type { KnowledgeTopic } from './types.js';

/** The demonstration provider knows these topics and nothing else, and says so. */
export const knowledge: KnowledgeTopic[] = [...mathematics, ...sciences, ...humanities];

const words = (text: string) => ` ${text.toLowerCase().replace(/[^\p{L}\p{N}^]+/gu, ' ').trim()} `;

/** The topic with the longest matching keyword. Whole words only, so "phone" does not match "ph". */
export function findTopic(text: string): KnowledgeTopic | null {
  const haystack = words(text);
  let best: { topic: KnowledgeTopic; length: number } | null = null;
  for (const topic of knowledge) {
    for (const keyword of [topic.en.name, topic.sw.name, ...topic.keywords]) {
      const needle = words(keyword);
      if (haystack.includes(needle) && needle.length > (best?.length ?? 0)) best = { topic, length: needle.length };
    }
  }
  return best?.topic ?? null;
}
