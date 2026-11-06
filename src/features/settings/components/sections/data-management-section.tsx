"use client";

import { Upload, Download, HardDrive } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { FeatureGate } from "@/features/premium/components/feature-gate";
import { PREMIUM_FEATURES } from "@/lib/premium";
import { DriveConnectionCard } from "@/features/drive/components/drive-connection-card";
import { SettingsSection, SettingsRow } from "../settings-ui";

interface DataManagementSectionProps {
  onExport: () => void;
  onImport: (e: React.ChangeEvent<HTMLInputElement>) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
}

export function DataManagementSection({
  onExport,
  onImport,
  fileInputRef,
}: DataManagementSectionProps) {
  return (
    <>
      <FeatureGate feature={PREMIUM_FEATURES.DRIVE_SYNC}>
        <SettingsSection
          icon={HardDrive}
          title="Google Drive"
          description="Back up and sync your app data across devices"
        >
          <DriveConnectionCard />
        </SettingsSection>
      </FeatureGate>

      <SettingsSection
        icon={Download}
        title="Export &amp; Import"
        description="Download or restore a local JSON backup of your data"
      >
        <SettingsRow label="Export Data" hint="Download a full JSON backup of all your data">
          <Button variant="outline" size="sm" className="gap-2 shrink-0" onClick={onExport}>
            <Upload className="size-3.5" aria-hidden="true" />
            Export
          </Button>
        </SettingsRow>

        <Separator />

        <SettingsRow label="Import Data" hint="Merge a JSON backup file into your existing data">
          <Button
            variant="outline"
            size="sm"
            className="gap-2 shrink-0"
            onClick={() => fileInputRef.current?.click()}
          >
            <Download className="size-3.5" aria-hidden="true" />
            Import
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={onImport}
          />
        </SettingsRow>
      </SettingsSection>
    </>
  );
}
