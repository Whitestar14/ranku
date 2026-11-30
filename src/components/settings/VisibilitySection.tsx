import React from "react";
import {
  Hash,
  Type,
  Calendar,
  Droplets,
  Star,
  Image as ImageIcon,
} from "lucide-react";
import { SettingButtonGroup, SettingRow } from "@/components/ui/SettingCard";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Toggle } from "@/components/ui/Toggle";
import {
  Field,
  SectionHeader,
  SettingsCard,
  settingsCardStyle,
} from "./SettingsParts";
import { LabelAlign, ProjectType, VisualToggleKey } from "@/types";

interface VisibilitySectionProps {
  projectType: ProjectType;
  showNumbers: boolean;
  showTitle: boolean;
  showDate: boolean;
  showWatermark: boolean;
  showScores: boolean;
  showImages: boolean;
  showRowTitles: boolean;
  showTileLabels: boolean;
  labelAlign: LabelAlign;
  onVisualToggle: (key: VisualToggleKey) => void;
  onLabelAlignChange: (align: LabelAlign) => void;
}

export const VisibilitySection: React.FC<VisibilitySectionProps> = ({
  projectType,
  showNumbers,
  showTitle,
  showDate,
  showWatermark,
  showScores,
  showImages,
  showRowTitles,
  showTileLabels,
  labelAlign,
  onVisualToggle,
  onLabelAlignChange,
}) => {
  const showsTileLabels = projectType !== "list";
  return (
    <div className="flex flex-col gap-2.5">
      <SectionHeader>Visibility</SectionHeader>

      <SettingButtonGroup
        className="mx-4 rounded-card overflow-hidden"
        style={settingsCardStyle}
      >
        {(projectType === "ranking" || projectType === "list") && (
          <SettingRow
            asLabel
            icon={<Hash size={16} />}
            iconBg="bg-primary/15 text-primary"
            label="Numbers"
            right={
              <Toggle
                checked={showNumbers}
                onCheckedChange={() => onVisualToggle("showNumbers")}
                aria-label="Numbers"
              />
            }
          />
        )}
        {projectType === "list" && (
          <SettingRow
            asLabel
            icon={<Star size={16} />}
            iconBg="bg-accent-yellow/15 text-accent-yellow"
            label="Scores"
            right={
              <Toggle
                checked={showScores}
                onCheckedChange={() => onVisualToggle("showScores")}
                aria-label="Scores"
              />
            }
          />
        )}
        {projectType === "list" && (
          <SettingRow
            asLabel
            icon={<ImageIcon size={16} />}
            iconBg="bg-primary/15 text-primary"
            label="Images"
            right={
              <Toggle
                checked={showImages}
                onCheckedChange={() => onVisualToggle("showImages")}
                aria-label="Images"
              />
            }
          />
        )}
        <SettingRow
          asLabel
          icon={<Type size={16} />}
          iconBg="bg-accent-green/15 text-accent-green"
          label="Board Title"
          right={
            <Toggle
              checked={showTitle}
              onCheckedChange={() => onVisualToggle("showTitle")}
              aria-label="Board Title"
            />
          }
        />
        {projectType === "list" && (
          <SettingRow
            asLabel
            icon={<Type size={16} />}
            iconBg="bg-accent-teal/15 text-accent-teal"
            label="Row Titles"
            right={
              <Toggle
                checked={showRowTitles}
                onCheckedChange={() => onVisualToggle("showRowTitles")}
                aria-label="Row Titles"
              />
            }
          />
        )}
        {showsTileLabels && (
          <SettingRow
            asLabel
            icon={<Type size={16} />}
            iconBg="bg-accent-pink/15 text-accent-pink"
            label="Image Titles"
            right={
              <Toggle
                checked={showTileLabels}
                onCheckedChange={() => onVisualToggle("showTileLabels")}
                aria-label="Image Titles"
              />
            }
          />
        )}
        <SettingRow
          asLabel
          icon={<Calendar size={16} />}
          iconBg="bg-accent-orange/15 text-accent-orange"
          label="Date"
          right={
            <Toggle
              checked={showDate}
              onCheckedChange={() => onVisualToggle("showDate")}
              aria-label="Date"
            />
          }
        />
        <SettingRow
          asLabel
          icon={<Droplets size={16} />}
          iconBg="bg-accent-purple/15 text-accent-purple"
          label="Watermark"
          right={
            <Toggle
              checked={showWatermark}
              onCheckedChange={() => onVisualToggle("showWatermark")}
              aria-label="Watermark"
            />
          }
        />
      </SettingButtonGroup>

      {/* Where a caption sits belongs to the caption, so it is offered here —
          and only while there is a caption to place. */}
      {showsTileLabels && showTileLabels && (
        <SettingsCard className="mx-4 divide-y divide-hairline">
          <Field label="Image Title Position">
            <SegmentedControl
              value={labelAlign}
              onChange={(val) => onLabelAlignChange(val as LabelAlign)}
              options={[
                { value: "center", label: "Centered" },
                { value: "left", label: "Left" },
              ]}
            />
          </Field>
        </SettingsCard>
      )}
    </div>
  );
};
