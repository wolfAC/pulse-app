import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FeatureGate } from "@/features/premium/components/feature-gate";
import { PREMIUM_FEATURES } from "@/lib/premium";
import { DriveConnectionCard } from "@/features/drive/components/drive-connection-card";
import { SettingsSection } from "../settings-ui";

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
    <SettingsSection
      icon={Download}
      title="Data Management"
      description="Export or import your financial data"
    >
      <div className="space-y-6">
        <FeatureGate feature={PREMIUM_FEATURES.DRIVE_SYNC}>
          <DriveConnectionCard />
        </FeatureGate>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button variant="outline" onClick={onExport} className="flex-1 gap-2">
            <Upload className="h-4 w-4" />
            Export Data
          </Button>
          <Button
            variant="outline"
            className="flex-1 gap-2"
            onClick={() => fileInputRef.current?.click()}
          >
            <Download className="h-4 w-4" />
            Import Data
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={onImport}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Export creates a JSON backup of all your data. Import will merge with
          existing data.
        </p>
      </div>
    </SettingsSection>
  );
}

import { Upload } from "lucide-react"; // Fixed import
