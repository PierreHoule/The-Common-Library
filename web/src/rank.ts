/** Which of two materials in one plane lies in front, the same way every time: what is written, painted or laid on something before everything else. */
const LAID = ["written", "inked", "woven", "label", "carpet", "pressed", "rings", "leather", "cobalt", "quarry", "brass"];
export const rank = (kind: string) => (LAID.includes(kind) ? 1.2 : ([...kind].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7) / 997) * 0.2).toFixed(4);
