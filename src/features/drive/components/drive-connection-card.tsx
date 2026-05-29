"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useDrive } from "../hooks/useDrive";
import { Cloud, CloudOff, Loader2 } from "lucide-react";

export function DriveConnectionCard() {
  const { isConnected, connectDrive, disconnectDrive, isConnecting } = useDrive();

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className={cn(
            "p-2 rounded-lg",
            isConnected ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
          )}>
            {isConnected ? <Cloud className="size-5" /> : <CloudOff className="size-5" />}
          </div>
          <div>
            <CardTitle>Google Drive Backup</CardTitle>
            <CardDescription>
              Securely back up your app data to your private Drive space.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
          <span className="text-sm font-medium">Connection Status</span>
          <span className={cn(
            "text-xs font-bold uppercase tracking-wider",
            isConnected ? "text-emerald-500" : "text-rose-500"
          )}>
            {isConnected ? "Connected" : "Disconnected"}
          </span>
        </div>

        <Button
          className="w-full gap-2"
          onClick={isConnected ? disconnectDrive : connectDrive}
          disabled={isConnecting}
        >
          {isConnecting ? (
            <Loader2 className="size-4 animate-spin" />
          ) : isConnected ? (
            "Disconnect Google Drive"
          ) : (
            "Connect Google Drive"
          )}
        </Button>
      </CardContent>
    </Card>
  );
}

function cn(...classes: string[]) {
  return classes.filter(Boolean).join(" ");
}
