export interface SyncableEntity {
  id: string;
  createdAt: string;
  updatedAt: string;
  deleted: boolean;
  deletedAt?: string;
  sourceDevice: string;
  syncVersion: number;
  [key: string]: unknown;
}
