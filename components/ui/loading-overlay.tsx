"use client";

import { selectIsAnyLoading } from "@/store/selectors";
import { Zap } from "lucide-react";
import { useSelector } from "react-redux";
export default function LoadingOverlay() {
  const isLoading = useSelector(selectIsAnyLoading);

  return (
    <div
      className={`fixed inset-0 z-9999 flex flex-col items-center justify-center bg-background/80 backdrop-blur-sm transition-opacity duration-200 ${
        isLoading ? "opacity-100" : "opacity-0 pointer-events-none"
      }`}
    >
      <div className="flex flex-col items-center gap-2">
        <div className="logo-breathe size-12 rounded-lg bg-primary flex items-center justify-center">
          <Zap className="size-6 text-primary-foreground" />
        </div>
        <span className="text-sm text-muted-foreground">Loading…</span>
      </div>

      <style jsx>{`
        @keyframes logo-breathe {
          0%,
          100% {
            transform: scale(1);
            opacity: 1;
          }
          50% {
            transform: scale(1.12);
            opacity: 0.75;
          }
        }
        .logo-breathe {
          animation: logo-breathe 1.5s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}
