export type SearchResultType =
  | 'goal'
  | 'transaction'
  | 'budget'
  | 'savingsGoal'
  | 'healthEntry'
  | 'healthWorkout'
  | 'medicine'
  | 'review'
  | 'event'
  | 'habit'
  | 'notification'
  | 'learningItem';

// Step 1: global search navigates here (module page with ?open=id)
export const SEARCH_ROUTE_MAP: Record<SearchResultType, (id: string) => string> = {
  goal:          (id) => `/goals?open=${id}`,
  transaction:   (id) => `/finance?open=${id}`,
  budget:        (id) => `/finance?open=${id}`,
  savingsGoal:   (id) => `/finance?open=${id}`,
  healthEntry:   (id) => `/health?open=${id}`,
  healthWorkout: (id) => `/health?open=${id}`,
  medicine:      (id) => `/health?open=${id}`,
  review:        (id) => `/performance?open=${id}`,
  event:         (id) => `/events?open=${id}`,
  habit:         (id) => `/habits?open=${id}`,
  notification:  (id) => `/notifications?open=${id}`,
  learningItem:  (id) => `/learning?open=${id}`,
};

// Step 2: module page fires this internally after mount (within its own layout)
export const MODULE_MODAL_PATH: Record<SearchResultType, (id: string) => string> = {
  goal:          (id) => `/goals/edit/${id}`,
  transaction:   (id) => `/finance/transaction/edit/${id}`,
  budget:        (id) => `/finance/transaction/edit/${id}`,
  savingsGoal:   (id) => `/finance/transaction/edit/${id}`,
  healthEntry:   (id) => `/health/edit/${id}`,
  healthWorkout: (id) => `/health/edit/${id}`,
  medicine:      (id) => `/health/edit/${id}`,
  review:        (id) => `/performance/edit/${id}`,
  event:         (id) => `/events/edit/${id}`,
  habit:         (id) => `/habits/edit/${id}`,
  notification:  (id) => `/notifications/notification/${id}`,
  learningItem:  (id) => `/learning/edit/${id}`,
};
