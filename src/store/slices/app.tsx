import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export type Theme = "light" | "dark" | "system";

interface AppState {
  theme: Theme;
  sidebarOpen: boolean;
  appLocked: boolean;
  currency: string;
  primaryColor: string;
  loading: boolean;
  premiumModalOpen: boolean;
}

const initialState: AppState = {
  theme: "dark",
  sidebarOpen: true,
  appLocked: false,
  currency: "INR",
  primaryColor: "oklch(0.65 0.2 250)", // default violet
  loading: false,
  premiumModalOpen: false,
};

const appSlice = createSlice({
  name: "app",
  initialState,
  reducers: {
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },

    setTheme(state, action: PayloadAction<Theme>) {
      state.theme = action.payload;
    },
    setCurrency(state, action: PayloadAction<string>) {
      state.currency = action.payload;
    },
    setPrimaryColor(state, action: PayloadAction<string>) {
      state.primaryColor = action.payload;
    },
    toggleSidebar(state) {
      state.sidebarOpen = !state.sidebarOpen;
    },
    setSidebarOpen(state, action: PayloadAction<boolean>) {
      state.sidebarOpen = action.payload;
    },
    lockApp(state) {
      state.appLocked = true;
    },
    unlockApp(state) {
      state.appLocked = false;
    },
    togglePremiumModal(state, action: PayloadAction<boolean>) {
      state.premiumModalOpen = action.payload;
    },
  },
});

export const {
  setTheme,
  setCurrency,
  setPrimaryColor,
  toggleSidebar,
  setSidebarOpen,
  lockApp,
  unlockApp,
  setLoading,
  togglePremiumModal,
} = appSlice.actions;

export default appSlice.reducer;
