/** Unsent quiz answers. They stay in this tab only, and leave with the person who signs out. */
const PREFIX = 'eduai.answers.';
export const drafts = {
  read: (key: string): Record<string, string> => { try { return JSON.parse(sessionStorage.getItem(PREFIX + key) ?? '{}') as Record<string, string>; } catch { return {}; } },
  write: (key: string, answers: Record<string, string>) => { try { sessionStorage.setItem(PREFIX + key, JSON.stringify(answers)); } catch { /* storage is blocked or full */ } },
  remove: (key: string) => { try { sessionStorage.removeItem(PREFIX + key); } catch { /* storage is blocked */ } },
  clear: () => { try { Object.keys(sessionStorage).filter((key) => key.startsWith(PREFIX)).forEach((key) => sessionStorage.removeItem(key)); } catch { /* storage is blocked */ } },
};
