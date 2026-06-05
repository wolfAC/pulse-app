export interface SyncableEntity {
  id: string;
  createdAt: number;
  updatedAt: number;
  deleted: boolean;
  deletedAt?: number;
  sourceDevice: string;
  syncVersion: number;
  [key: string]: unknown;
}
