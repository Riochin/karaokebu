const modulus = 2147483647;
const multiplier = 48271;

export const createRandom = (seed: number) => {
  let state = (Math.abs(Math.trunc(seed)) % (modulus - 1)) + 1;
  return () => {
    state = (state * multiplier) % modulus;
    return (state - 1) / (modulus - 1);
  };
};
