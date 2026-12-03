import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SettingRow } from "@/components/ui/SettingCard";
import { Toggle } from "@/components/ui/Toggle";
import { SettingsSection } from "@/components/ui/SettingsSection";
import { Field, NumberedSlider } from "./SettingsParts";
import { StepperRow } from "./StepperRow";
import {
  SETTING_GROUPS,
  itemApplies,
  type SettingGroup,
  type SettingItem,
  type SettingsContext,
} from "@/core/board/boardSettings";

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
    case "custom":
      return <Field label={item.label}>{control.render(ctx)}</Field>;
  }
};

const ItemBlock: React.FC<{ item: SettingItem; ctx: SettingsContext }> = ({
  item,
  ctx,
}) => {
  if (!itemApplies(item, ctx)) return null;

  /* A feature's options sit directly beneath it, full width, with no indent or
     rail: they are more rows of the same card, not a sub-panel. */
  const children = item.children?.filter((child) => itemApplies(child, ctx));
  const reveals =
    item.control.kind === "toggle"
      ? item.control.value(ctx)
      : item.control.kind === "segmented"
        ? item.control.value(ctx) === "on"
        : false;

  return (
    <div>
      <ControlRow item={item} ctx={ctx} />
      <AnimatePresence initial={false}>
        {reveals && children && children.length > 0 && (
          <motion.div
            key="options"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
            className="overflow-hidden"
          >
            <div className="divide-y divide-hairline">
              {children.map((child) => (
                <ControlRow key={child.id} item={child} ctx={ctx} />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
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
    <SettingsSection title={group.title} raised>
      {items.map((item) => (
        <ItemBlock key={item.id} item={item} ctx={ctx} />
      ))}
    </SettingsSection>
  );
};

/**
 * The rail's settings, read from `boardSettings` and rendered generically.
 * Boards do not render their own controls; they supply a `SettingsContext`.
 */
export const BoardSettings: React.FC<{ ctx: SettingsContext }> = ({ ctx }) => (
  <>
    {SETTING_GROUPS.map((group) => (
      <Group key={group.id} group={group} ctx={ctx} />
    ))}
  </>
);
