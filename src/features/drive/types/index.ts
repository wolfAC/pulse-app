export interface DriveToken {
  accessToken: string;
  refreshToken: string;
  expiry: number;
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
