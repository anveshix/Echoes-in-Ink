// Whole-app licence audit (Dec 26, stage 3): the short credit shown under a picture (चित्र श्रेय).
// CC BY and CC BY-SA ask for the author's name and the licence where people can see them.
export type CreditedPlate = { attribution?: string } | undefined | null;

const OWN = "© PP Creations - Paras Pranav";

export function plateCreditText(plate: CreditedPlate): string | null {
  const a = (plate?.attribution || "").trim();
  if (!a) return null;
  if (a.includes(OWN)) return OWN;
  const parts = a.split(/\s·\s/).map((p) => p.trim());
  const licence = parts.find((p) => /^CC BY/i.test(p));
  if (!licence) return null;
  let who = parts[0];
  if (who.includes(" — ")) who = who.split(" — ").slice(1).join(" — ").trim();
  who = who.replace(/^photo by/i, "Photo by");
  return `${who} · ${licence}`;
}
