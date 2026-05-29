import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/providers/AuthProvider";
import { Zap } from "lucide-react";
import { useState } from "react";
import { userRepo } from "@/repositories/userRepo";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export function AuthForm() {
  const { signInWithGoogle, setManualSession, user, isAuthenticated } =
    useAuth();
  const [email, setEmail] = useState("");
  const [pin, setPin] = useState("");
  const router = useRouter();

  const handleLocalLogin = async () => {
    if (!email || !pin) {
      toast.error("Please enter both email and PIN");
      return;
    }

    try {
      const userProfile = await userRepo.getUser(email);
      if (userProfile && userProfile.pin === pin) {
        setManualSession(email);
        router.replace("/");
      } else {
        toast.error("Invalid email or PIN");
      }
    } catch (error) {
      toast.error("An error occurred during login");
    }
  };

  if (isAuthenticated) {
    return (
      <div className="text-center">
        You are already signed in as {user?.email}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 w-full max-w-sm mx-auto p-6 bg-background border rounded-2xl shadow-sm">
      <div className="flex flex-col items-center gap-2">
        <div className="flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Zap className="size-6" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight">Welcome to Pulse</h1>
        <p className="text-sm text-muted-foreground text-center">
          Sign in to access your health, finance, and productivity data.
        </p>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="pin">PIN</Label>
          <Input
            id="pin"
            type="password"
            placeholder="••••"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            maxLength={6}
          />
        </div>
        <Button className="w-full" onClick={handleLocalLogin}>
          Continue
        </Button>
      </div>

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-background px-2 text-muted-foreground">
            Or continue with
          </span>
        </div>
      </div>

      <Button
        variant="outline"
        className="w-full gap-2"
        onClick={signInWithGoogle}
      >
        <img
          src="https://www.google.com/favicon.ico"
          className="size-4"
          alt="Google"
        />
        Sign in with Google
      </Button>
    </div>
  );
}
