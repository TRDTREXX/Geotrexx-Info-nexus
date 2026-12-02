export function cleanText(input: string | null | undefined): string {
  if (!input) return '';
  return input
    .replace(/\u00c2\u20ac\u00a2|\u00e2\u20ac\u00a2|\u2022/g, '|')
    .replace(/\u00e2\u20ac\u201d|\u00e2\u20ac\u201c|\u2014|\u2013/g, '-')
    .replace(/\u00c2\u201e\u00a2|\u00e2\u201e\u00a2|\u2122/g, 'TM')
    .replace(/\u00e2\u20ac\u2122|\u2019/g, "'")
    .replace(/\u00e2\u20ac\u0153|\u00e2\u20ac\u009d|\u201c|\u201d/g, '"')
    .replace(/\u00c2\u00b1|\u00b1/g, '+/-')
    .replace(/\u00A0/g, ' ')
    .trim();
}
