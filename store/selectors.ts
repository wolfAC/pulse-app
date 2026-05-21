import { RootState } from "./store";

export const selectIsAnyLoading = (state: RootState) =>
  state.app.loading ||
  state.auth.loading ||
  state.finance.loading ||
  state.performance.loading ||
  state.goals.loading ||
  state.health.loading;
