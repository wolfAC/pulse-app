import { useSelector } from "react-redux";
import { RootState } from "@/store/index";

/**
 * Hook to retrieve the current authenticated user's email from the Redux store.
 * This replaces the need for this value to be in a global context.
 */
export function useCurrentEmail(): string {
  return useSelector((state: RootState) => state.auth.currentEmail) ?? "";
}
