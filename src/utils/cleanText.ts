export function cleanText(input: string | null | undefined): string {
  if (!input) return '';
  return input
    .replace(/|||||/g, '|')
    .replace(/-|-|-|-/g, '-')
    .replace(/TM|TM|TM/g, 'TM')
    .replace(/â€TM|'/g, "'")
    .replace(/"|â€|"|"/g, '"')
    .replace(/+/-|+/-/g, '+/-')
    .replace(/\u00A0/g, ' ')
    .trim();
}
