import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const readOnServer = (): undefined => {};

export const useClientValue = <T>(read: () => T): T | undefined =>
  useSyncExternalStore(subscribe, read, readOnServer);
