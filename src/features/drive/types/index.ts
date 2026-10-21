export interface DriveToken {
  accessToken: string;
  expiry: number;
  refreshToken?: string;
}

export interface DriveBackupMetadata {
  backupId: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
  appVersion: string;
  backupSize: number;
}

export interface DriveServiceConfig {
  clientId: string;
  scopes: string[];
}

/** Per-field source choice for a manually-merged sync conflict resolution. */
export type FieldChoices = Record<string, "local" | "remote">;
