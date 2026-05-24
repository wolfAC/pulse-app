import { combineReducers, UnknownAction } from "@reduxjs/toolkit";
import appReducer from "./slices/app";
import authReducer from "./slices/auth";

const combinedReducer = combineReducers({
  auth: authReducer,
  app: appReducer,
});

export type AppState = ReturnType<typeof combinedReducer>;

type ImportStateAction = {
  type: "IMPORT_STATE";
  payload: AppState;
};

const rootReducer = (state: AppState | undefined, action: UnknownAction | ImportStateAction): AppState => {
  if (action.type === "IMPORT_STATE") {
    return (action as ImportStateAction).payload;
  }
  return combinedReducer(state, action as UnknownAction) as AppState;
};

export default rootReducer;
