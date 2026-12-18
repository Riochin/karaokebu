const digest = async (value: string) =>
  new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));

export const matchesSecret = async (given: string, expected: string | undefined) => {
  if (!expected) {
    return false;
  }
  const [a, b] = await Promise.all([digest(given), digest(expected)]);
  return a.every((byte, index) => byte === b[index]);
};
