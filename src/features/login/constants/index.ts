export const AUTH_MESSAGES = {
  incorrectPin: "Incorrect PIN. Try again.",
  noPin: "This profile has no PIN. Use Google.",
  unexpected: "Something went wrong. Try again.",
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
