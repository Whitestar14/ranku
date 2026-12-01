import React from "react";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SettingRow } from "@/components/ui/SettingCard";
import { Toggle } from "@/components/ui/Toggle";
import { Field, NumberedSlider, SectionHeader, SettingsCard } from "./SettingsParts";
import { StepperRow } from "./StepperRow";
import {
  DECORATION_GROUPS,
  DIMENSION_GROUPS,
  itemApplies,
  type SettingGroup,
  type SettingItem,
  type SettingsContext,
} from "./boardSettings";

/* One accent for every settings icon: the rail is a control surface, not a
   legend, and a rainbow of tints made the groups harder to scan. */
const ICON_BG = "bg-primary/15 text-primary";

const ControlRow: React.FC<{
  item: SettingItem;
  ctx: SettingsContext;
}> = ({ item, ctx }) => {
  const control = item.control;

  switch (control.kind) {
    case "stepper":
      return (
        <StepperRow
          label={item.label}
          value={control.value(ctx)}
          min={control.min}
          max={control.max}
          onChange={(value) => control.onChange(ctx, value)}
        />
      );
    case "slider":
      return (
        <NumberedSlider
          label={item.label}
          value={control.value(ctx)}
          min={control.min}
          max={control.max}
          step={control.step}
          suffix={control.suffix}
          onChange={(value) => control.onChange(ctx, value)}
        />
      );
    case "segmented":
      return (
        <Field label={item.label}>
          <SegmentedControl
            value={control.value(ctx)}
            onChange={(value) => control.onChange(ctx, value)}
            options={control.options}
          />
        </Field>
      );
    case "toggle": {
      const Icon = item.icon;
      return (
        <SettingRow
          asLabel
          icon={Icon ? <Icon size={16} /> : undefined}
          iconBg={ICON_BG}
          label={item.label}
          right={
            <Toggle
              checked={control.value(ctx)}
              onCheckedChange={(value) => control.onChange(ctx, value)}
              aria-label={item.label}
            />
          }
        />
      );
    }
  }
};

const ItemBlock: React.FC<{ item: SettingItem; ctx: SettingsContext }> = ({
  item,
  ctx,
}) => {
  if (!itemApplies(item, ctx)) return null;

  /* A toggle that owns options reveals them under itself, indented, only while
     it is on. That is what keeps "Image Titles" from reading as three separate
     switches scattered across the panel. */
  const revealsOptions =
    item.control.kind === "toggle" &&
    item.control.value(ctx) &&
    item.children &&
    item.children.length > 0;

  return (
    <div>
      <ControlRow item={item} ctx={ctx} />
      {revealsOptions && (
        <div className="pl-11 pr-2.5 pb-2">
          <div
            className="overflow-hidden rounded-chip divide-y divide-hairline"
            style={{ backgroundColor: "var(--color-surface-secondary)" }}
          >
            {item.children!
              .filter((child) => itemApplies(child, ctx))
              .map((child) => (
                <ControlRow key={child.id} item={child} ctx={ctx} />
              ))}
          </div>
        </div>
      )}
    </div>
  );
};

const Group: React.FC<{ group: SettingGroup; ctx: SettingsContext }> = ({
  group,
  ctx,
}) => {
  const items = group.items.filter((item) => itemApplies(item, ctx));
  if (items.length === 0) return null;

  return (
    <div className="flex flex-col gap-2.5">
      <SectionHeader>{group.title}</SectionHeader>
      <SettingsCard className="divide-y divide-hairline">
        {items.map((item) => (
          <ItemBlock key={item.id} item={item} ctx={ctx} />
        ))}
      </SettingsCard>
    </div>
  );
};

/**
 * The rail's settings, read from `boardSettings` and rendered generically.
 * Boards do not render their own controls; they supply a `SettingsContext`.
 */
export const BoardSettings: React.FC<{ ctx: SettingsContext }> = ({ ctx }) => (
  <>
    {DIMENSION_GROUPS.map((group) => (
      <Group key={group.id} group={group} ctx={ctx} />
    ))}
    {DECORATION_GROUPS.map((group) => (
      <Group key={group.id} group={group} ctx={ctx} />
    ))}
  </>
);
