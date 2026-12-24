import { conflict } from './errors.js';

/** state -> event -> next state. Anything missing from the table is not in the UML diagram and is refused. */
export type TransitionTable<S extends string, E extends string> = Record<S, Partial<Record<E, S>>>;

export function nextState<S extends string, E extends string>(
  machine: string,
  table: TransitionTable<S, E>,
  from: S,
  event: E,
): S {
  const to = table[from][event];
  if (!to) throw conflict('INVALID_TRANSITION', `${machine}: "${event}" is not allowed while the state is ${from}.`);
  return to;
}
