import { useSyncExternalStore } from "react";

const subscribeNever = () => () => {};

export const useClientValue = <T extends string | number | boolean | null>(
  getClientValue: () => T,
  serverValue: T,
) => useSyncExternalStore(subscribeNever, getClientValue, () => serverValue);
