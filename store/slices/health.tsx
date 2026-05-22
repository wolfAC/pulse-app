import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import type {
  HealthEntry,
  HealthState,
  Medicine,
  MedicineLog,
  Workout,
} from "@/lib/types/health";
import { sampleHealthEntries, sampleMedicineLogs, sampleMedicines, sampleWorkouts } from "@/lib/constants/samples";

const initialState: HealthState = {
  entries: sampleHealthEntries,
  workouts: sampleWorkouts,
  medicines: sampleMedicines,
  medicineLogs: sampleMedicineLogs,
  loading: false,
};

const healthSlice = createSlice({
  name: "health",
  initialState,
  reducers: {
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },

    // ── existing ────────────────────────────────────────────────────────────
    addEntry: (state, action: PayloadAction<HealthEntry>) => {
      state.entries.unshift(action.payload);
    },
    addWorkout: (state, action: PayloadAction<Workout>) => {
      state.workouts.unshift(action.payload);
    },
    deleteWorkout: (state, action: PayloadAction<string>) => {
      state.workouts = state.workouts.filter((w) => w.id !== action.payload);
    },

    // ── medicines ───────────────────────────────────────────────────────────
    addMedicine: (state, action: PayloadAction<Medicine>) => {
      state.medicines.push(action.payload);
    },
    updateMedicine: (state, action: PayloadAction<Medicine>) => {
      const index = state.medicines.findIndex(
        (m) => m.id === action.payload.id,
      );
      if (index !== -1) state.medicines[index] = action.payload;
    },
    deleteMedicine: (state, action: PayloadAction<string>) => {
      state.medicines = state.medicines.filter((m) => m.id !== action.payload);
      state.medicineLogs = state.medicineLogs.filter(
        (l) => l.medicineId !== action.payload,
      );
    },

    // ── medicine logs ───────────────────────────────────────────────────────
    logMedicine: (state, action: PayloadAction<MedicineLog>) => {
      const existing = state.medicineLogs.findIndex(
        (l) =>
          l.medicineId === action.payload.medicineId &&
          l.scheduledDate === action.payload.scheduledDate &&
          l.userEmail === action.payload.userEmail,
      );
      if (existing !== -1) {
        state.medicineLogs[existing] = action.payload;
      } else {
        state.medicineLogs.push(action.payload);
      }
    },
    unLogMedicine: (
      state,
      action: PayloadAction<{
        medicineId: string;
        scheduledDate: string;
        userEmail: string;
      }>,
    ) => {
      state.medicineLogs = state.medicineLogs.filter(
        (l) =>
          !(
            l.medicineId === action.payload.medicineId &&
            l.scheduledDate === action.payload.scheduledDate &&
            l.userEmail === action.payload.userEmail
          ),
      );
    },
  },
});

export const {
  addEntry,
  addWorkout,
  deleteWorkout,
  addMedicine,
  updateMedicine,
  deleteMedicine,
  logMedicine,
  unLogMedicine,
  setLoading,
} = healthSlice.actions;

export default healthSlice.reducer;
