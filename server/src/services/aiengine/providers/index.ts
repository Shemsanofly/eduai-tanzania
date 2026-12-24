import { env } from '../../../config/env.js';
import { AnthropicProvider } from './anthropic.provider.js';
import { DemoProvider } from './demo.provider.js';
import type { AIProvider } from './provider.js';

let provider: AIProvider | undefined;

/** Live only when both the key and the model are configured. */
export function aiProvider(): AIProvider {
  provider ??= env.ANTHROPIC_API_KEY && env.AI_MODEL && !env.isTest
    ? new AnthropicProvider(env.ANTHROPIC_API_KEY, env.AI_MODEL)
    : new DemoProvider();
  return provider;
}
