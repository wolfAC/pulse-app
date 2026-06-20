"use client";

import { AuthSplitLayout } from "@/components/layout/auth-split-layout";
import { Login } from "@/features/login/components/login";

export default function LoginPage() {
  return (
    <AuthSplitLayout fullScreenMobile>
      <Login />
    </AuthSplitLayout>
  );
}
