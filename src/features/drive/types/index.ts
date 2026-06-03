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
