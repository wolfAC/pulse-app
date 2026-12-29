export const AUTH_MESSAGES = {
  incorrectPin: "Wrong PIN. Try again.",
  noPin: "No PIN. Use Google.",
  unexpected: "Please try again.",
  noProfileTitle: "No profile on this device yet",
  noProfileText: "Sign in with Google to use your account here, or register a new profile.",
} as const;

export const AUTH_LABELS = {
  profile: "Profile",
  pin: "PIN",
  pinHint: "Enter your PIN",
  google: "Sign in with Google",
  register: "Register",
} as const;
