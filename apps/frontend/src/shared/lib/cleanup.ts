export const createCleanup = (label: string) => {
  const steps: (() => void)[] = [];
  return {
    add: (step: () => void) => {
      steps.push(step);
    },
    isPending: () => steps.length > 0,
    run: () => {
      for (const step of steps.splice(0).toReversed()) {
        try {
          step();
        } catch (error) {
          console.warn(`Failed to clean up ${label}`, error);
        }
      }
    },
  };
};
