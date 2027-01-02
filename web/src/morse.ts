// What the androids tell each other with their lanterns when they meet at the round table and nobody is about. It is real Morse code, and real Latin.

const CODE: Record<string, string> = { A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.", H: "....", I: "..", J: ".---", K: "-.-", L: ".-..", M: "--", N: "-.", O: "---", P: ".--.", Q: "--.-", R: ".-.", S: "...", T: "-", U: "..-", V: "...-", W: ".--", X: "-..-", Y: "-.--", Z: "--.." };
/** How long a dot is, in seconds. */
export const DOT = 0.11;
/** When the light is on and when it is off, in dots, beginning with on: a dash is three long, the gap within a letter one, between letters three, and between words seven. */
export function keyed(text: string): number[] {
  const out: number[] = []; text.toUpperCase().split(" ").forEach((word, w) => [...word].forEach((c, k) => { const signs = CODE[c]; if (!signs) throw new Error(`There is no sign for ${c}.`); if (out.length) out.push(k ? 3 : w ? 7 : 3); [...signs].forEach((s, j) => { if (j) out.push(1); out.push(s === "-" ? 3 : 1); }); }));
  return out;
}
/** Whether the light is on after so many seconds, or null when all has been said. */
export function lit(keys: number[], seconds: number): boolean | null { let t = seconds / DOT; for (let k = 0; k < keys.length; k++) { if (t < keys[k]) return k % 2 === 0; t -= keys[k]; } return null; }
/** What Aquinas says, and what Catalina answers. */
export const TALK: [string, string][] = [["SALVE", "SALVE"], ["QUID NOVI", "LIBRI"], ["PAX", "ET BONUM"], ["LEGE", "LEGI"], ["VERBA VOLANT", "SCRIPTA MANENT"]];
