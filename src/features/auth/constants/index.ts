export const AUTH_MESSAGES = {
  emailRequired: "Please enter your email",
  emailInvalid: "Please enter a valid email address",
  pinRequired: "PIN must be 6 digits",
  pinNumericOnly: "PIN must contain only numbers",
  accountNotFound: "No account found for this email",
  incorrectPin: "Incorrect PIN",
  unlocking: "Unlocking...",
  unlockDashboard: "Unlock Dashboard",
} as const;

export const AUTH_LABELS = {
  account: "Account",
  pin: "6-Digit PIN",
  pinHint: "Enter 6 digits for your secure PIN",
  newToPulse: "New to Pulse?",
  createAccount: "Create account",
} as const;
