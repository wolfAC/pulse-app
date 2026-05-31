import { AuthState } from "@/features/login/types";
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

const initialState: AuthState = {
  user: null,
  currentEmail: null,
  loading: false,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },

    login(state, action: PayloadAction<{ email: string }>) {
      state.currentEmail = action.payload.email;
    },

    logout(state) {
      state.currentEmail = null;
    },
  },
});

export const { login, logout, setLoading } = authSlice.actions;

export default authSlice.reducer;
