import { RootState } from ".";

export const selectIsAnyLoading = (state: RootState) =>
  state.app.loading || state.auth.loading;
