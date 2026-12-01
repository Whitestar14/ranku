import React from "react";
import { Slider } from "@/components/ui/Slider";

/**
 * A labelled field inside a settings card.
 * An optional value is echoed right-aligned next to the label.
 */
export const Field: React.FC<{
  label: string;
  value?: React.ReactNode;
  children: React.ReactNode;
}> = ({ label, value, children }) => (
  <div className="px-4 py-3.5 flex flex-col gap-2.5">
    <div className="flex items-center justify-between gap-3">
      <span className="text-footnote font-semibold text-text">{label}</span>
      {value !== undefined && (
        <span className="text-footnote font-semibold text-muted tabular-nums">
          {value}
        </span>
      )}
    </div>
    {children}
  </div>
);

/** A slider row with its label, live readout, and range endpoints. */
export const NumberedSlider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix?: string;
  onChange: (value: number) => void;
}> = ({ label, value, min, max, step, suffix = "px", onChange }) => (
  <div className="px-4 pt-3.5 pb-3 flex flex-col gap-1.5">
    <div className="flex justify-between items-center">
      <span className="text-footnote font-semibold text-text">{label}</span>
      <span className="text-footnote font-semibold text-muted tabular-nums">
        {value}
        {suffix}
      </span>
    </div>
    <Slider
      aria-label={label}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={onChange}
    />
    <div className="flex justify-between px-0.5 text-caption-2 text-muted tabular-nums">
      <span>
        {min}
        {suffix}
      </span>
      <span>
        {max}
        {suffix}
      </span>
    </div>
  </div>
);
