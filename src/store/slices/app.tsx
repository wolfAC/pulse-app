import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export type Theme = "light" | "dark" | "system";
export type UiScale = "minimal" | "compact" | "comfortable" | "large";
export type ActiveContext = "work" | "personal" | "all";

interface AppState {
  theme: Theme;
  sidebarOpen: boolean;
  appLocked: boolean;
  currency: string;
  primaryColor: string;
  workColor: string;
  personalColor: string;
  loading: boolean;
  premiumModalOpen: boolean;
  deviceId: string | null;
  premiumPopupDismissedAt: number | null;
  preferences: Record<string, unknown>;
  uiScale: UiScale;
  navItemOrder: string[];
  navShowLabels: boolean;
  activeContext: ActiveContext;
}

const initialState: AppState = {
  theme: "dark",
  sidebarOpen: true,
  appLocked: false,
  currency: "INR",
  primaryColor: "oklch(0.65 0.2 250)", // default violet
  workColor: "oklch(0.60 0.2 220)",    // default blue (indigo-adjacent)
  personalColor: "oklch(0.65 0.18 145)", // default green (emerald-adjacent)
  loading: false,
  premiumModalOpen: false,
  deviceId: null,
  premiumPopupDismissedAt: null,
  preferences: {},
  uiScale: "comfortable",
  navItemOrder: [],
  navShowLabels: true,
  activeContext: "all",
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
    setWorkColor(state, action: PayloadAction<string>) {
      state.workColor = action.payload;
    },
    setPersonalColor(state, action: PayloadAction<string>) {
      state.personalColor = action.payload;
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
    setDeviceId(state, action: PayloadAction<string>) {
      state.deviceId = action.payload;
    },
    setPremiumPopupDismissedAt(state, action: PayloadAction<number | null>) {
      state.premiumPopupDismissedAt = action.payload;
    },
    setPreferences(state, action: PayloadAction<Record<string, unknown>>) {
      state.preferences = { ...state.preferences, ...action.payload };
    },
    setUiScale(state, action: PayloadAction<UiScale>) {
      state.uiScale = action.payload;
    },
    setNavItemOrder(state, action: PayloadAction<string[]>) {
      state.navItemOrder = action.payload;
    },
    setNavShowLabels(state, action: PayloadAction<boolean>) {
      state.navShowLabels = action.payload;
    },
    setActiveContext(state, action: PayloadAction<ActiveContext>) {
      state.activeContext = action.payload;
    },
  },
});

export const {
  setTheme,
  setCurrency,
  setPrimaryColor,
  setWorkColor,
  setPersonalColor,
  toggleSidebar,
  setSidebarOpen,
  lockApp,
  unlockApp,
  setLoading,
  togglePremiumModal,
  setDeviceId,
  setPremiumPopupDismissedAt,
  setPreferences,
  setUiScale,
  setNavItemOrder,
  setNavShowLabels,
  setActiveContext,
} = appSlice.actions;

export default appSlice.reducer;
