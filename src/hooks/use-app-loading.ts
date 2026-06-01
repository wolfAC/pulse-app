import { useSelector } from "react-redux";
import { RootState } from "@/store/index";

/**
 * Hook to retrieve the global application loading state from the Redux store.
 * This replaces the need for this value to be in a global context.
 */
export function useAppLoading(): boolean {
  return useSelector((state: RootState) => state.app.loading) ?? false;
}
