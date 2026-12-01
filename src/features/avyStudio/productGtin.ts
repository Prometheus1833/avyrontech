/** Check the GTIN length and GS1 modulo-10 check digit without dropping leading zeros. */
export function isValidGtin(value: string): boolean {
  if (!/^(?:[0-9]{8}|[0-9]{12,14})$/.test(value)) return false;
  let sum = 0;
  let weight = 1;
  for (let index = value.length - 1; index >= 0; index--) {
    sum += Number(value[index]) * weight;
    weight = weight === 1 ? 3 : 1;
  }
  return sum % 10 === 0;
}
