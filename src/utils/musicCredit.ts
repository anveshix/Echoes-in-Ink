// Licence clean-up (Dec 26): the on-screen music credit (संगीत श्रेय). CC BY music must be credited
// where people can see it, with a link to its licence; CC0 is credited for provenance.
export type MusicCredit = { text: string; licenseUrl: string | null };

const LICENCES: { re: RegExp; label: string; url: string }[] = [
  { re: /CC BY 4\.0/i, label: "Licensed under CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" },
  { re: /CC BY 3\.0/i, label: "Licensed under CC BY 3.0", url: "https://creativecommons.org/licenses/by/3.0/" },
  { re: /CC0/i, label: "CC0 1.0 (public domain)", url: "https://creativecommons.org/publicdomain/zero/1.0/" },
];

export function musicCredit(attribution: string | undefined | null): MusicCredit | null {
  const raw = (attribution || "").trim();
  if (!raw) return null;
  // "Title — Artist (site) · CC BY 3.0 · Wikimedia Commons" or "Title — Artist, CC0 1.0; note"
  const work = raw.split(/\s·\s|,\s*CC|;\s/)[0].trim();
  const lic = LICENCES.find((l) => l.re.test(raw));
  return lic
    ? { text: `Music: ${work} · ${lic.label}`, licenseUrl: lic.url }
    : { text: `Music: ${work}`, licenseUrl: null };
}
