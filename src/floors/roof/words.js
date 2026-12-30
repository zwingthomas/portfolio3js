// Small helpers for the words on the roof's pages.

// The host of an address, the way a reader would say it: "k-punk.org".
export function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

// plural(1, 'note') -> '1 note'; plural(3, 'note') -> '3 notes'
export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

// ['a', 'b', 'c'] -> 'a, b and c'
export function listed(words) {
  if (words.length < 2) return words.join('');
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}
