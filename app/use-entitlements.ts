// The signed-in account's entitlements as a React hook (app/account-identity.ts keeps them, framework-free).
import { useSyncExternalStore } from "react";
import { entitlements } from "./account-identity";

export const useEntitlements = () => useSyncExternalStore(entitlements.subscribe, entitlements.get, entitlements.get);
