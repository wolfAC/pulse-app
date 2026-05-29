"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/providers/AuthProvider";
import { driveService } from "../services/drive.service";
import { DriveToken } from "../types";

export function useDrive() {
  const { isAuthenticated, user } = useAuth();
  const [driveToken, setDriveToken] = useState<DriveToken | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);

  useEffect(() => {
    const savedToken = localStorage.getItem("drive_token");
    if (savedToken) {
      setDriveToken(JSON.parse(savedToken));
    }
  }, []);

  const connectDrive = async () => {
    setIsConnecting(true);
    try {
      const url = await driveService.getAuthUrl();
      window.location.href = url;
    } catch (error) {
      console.error("Drive connection failed:", error);
    } finally {
      setIsConnecting(false);
    }
  };

  const disconnectDrive = async () => {
    localStorage.removeItem("drive_token");
    setDriveToken(null);
  };

  const ensureValidToken = async () => {
    if (!driveToken) return null;
    if (Date.now() < driveToken.expiry - 60000) return driveToken.accessToken;

    if (!driveToken.refreshToken) throw new Error("No refresh token available");

    try {
      const newToken = await driveService.refreshAccessToken(driveToken.refreshToken);
      localStorage.setItem("drive_token", JSON.stringify(newToken));
      setDriveToken(newToken);
      return newToken.accessToken;
    } catch (error) {
      disconnectDrive();
      throw error;
    }
  };

  return {
    driveToken,
    isConnecting,
    connectDrive,
    disconnectDrive,
    ensureValidToken,
    isConnected: !!driveToken,
  };
}
