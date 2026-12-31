export function normalizeCustomerName(value: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");
}

// Bounded edit distance keeps typo matching inexpensive for unrelated names.
function editDistance(left: string, right: string, maximum: number): number {
  if (Math.abs(left.length - right.length) > maximum) return maximum + 1;
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let row = 1; row <= left.length; row++) {
    const current = [row];
    let minimum = row;
    for (let column = 1; column <= right.length; column++) {
      current[column] = Math.min(
        current[column - 1] + 1,
        previous[column] + 1,
        previous[column - 1] + (left[row - 1] === right[column - 1] ? 0 : 1),
      );
      minimum = Math.min(minimum, current[column]);
    }
    if (minimum > maximum) return maximum + 1;
    previous = current;
  }
  return previous[right.length];
}

export function customerNameScore(query: string, candidate: string): number {
  const search = normalizeCustomerName(query);
  const name = normalizeCustomerName(candidate);
  if (!search || !name) return 0;
  const numbers: string[] = search.match(/\d+/g) ?? [];
  const candidateNumbers: string[] = name.match(/\d+/g) ?? [];
  if (numbers.some((number, index) => candidateNumbers[index] !== number)) return 0;
  if (search === name) return 100;
  if (name.includes(search)) return 90;
  if (search.length < 4) return 0;

  const maximum = Math.min(5, Math.max(1, Math.floor(search.length * 0.2)));
  const distance = editDistance(search, name, maximum);
  if (distance <= maximum) return 80 - distance;
  const tokens = search.split(" ");
  const words = name.split(" ");
  const matching = tokens.every(token => words.some(word => {
    if (/\d/.test(token)) return token === word;
    if (token === word) return true;
    return token.length >= 4 && editDistance(token, word, token.length >= 7 ? 2 : 1) <= (token.length >= 7 ? 2 : 1);
  }));
  return matching ? 70 : 0;
}
