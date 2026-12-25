export type ClassValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | ClassValue[]
  | Record<string, boolean | null | undefined>;

/**
 * Merges conditional Tailwind / CSS class tokens cleanly without external runtime overhead.
 */
export function cn(...inputs: ClassValue[]): string {
  const out: string[] = [];

  const push = (val: ClassValue): void => {
    if (!val) return;
    if (typeof val === 'string' || typeof val === 'number') {
      out.push(String(val));
      return;
    }
    if (Array.isArray(val)) {
      for (const item of val) push(item);
      return;
    }
    if (typeof val === 'object') {
      for (const [k, active] of Object.entries(val)) {
        if (active) out.push(k);
      }
    }
  };

  for (const input of inputs) push(input);
  return out.join(' ');
}
