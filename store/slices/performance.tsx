import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { PerformanceState, Review } from "@/lib/types/performance";
import { sampleReviews } from "@/lib/constants/samples";

const initialState: PerformanceState = {
  reviews: sampleReviews,
  loading: false,
};

const performanceSlice = createSlice({
  name: "performance",

  initialState,

  reducers: {
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },

    addReview: (state, action: PayloadAction<Review>) => {
      state.reviews.unshift(action.payload);
    },

    updateReview: (state, action: PayloadAction<Review>) => {
      const index = state.reviews.findIndex(
        (review) => review.id === action.payload.id,
      );

      if (index !== -1) {
        state.reviews[index] = action.payload;
      }
    },

    deleteReview: (state, action: PayloadAction<string>) => {
      state.reviews = state.reviews.filter(
        (review) => review.id !== action.payload,
      );
    },

    clearReviews: (state) => {
      state.reviews = [];
    },
  },
});

export const { addReview, updateReview, deleteReview, clearReviews, setLoading } =
  performanceSlice.actions;

export default performanceSlice.reducer;
