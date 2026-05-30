export interface UserModel {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  premium: boolean;
  premiumPlan?: string;
  premiumExpiresAt?: string;
}

export interface AuthState {
  user: UserModel | null;
  currentEmail: string | null;
  users: Record<string, UserProfile>;
  loading: boolean;
  isAuthenticated: boolean;
}

export interface UserProfile {
  email: string;
  name: string;
  pin: string;
  createdAt: number;
  selectedGoals: string[];
  avatar?: string;
}
