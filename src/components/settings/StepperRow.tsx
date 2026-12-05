import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { cn } from "@/utils";

/** A labelled number field with a step-down / step-up pair that repeats on hold. */
export const StepperRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, onChange }) => {
  const id = useId();
  const [draft, setDraft] = useState(String(value));
  const escapeRef = useRef(false);

  // Adopt external changes (stepper buttons, store updates from elsewhere).
  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commitValue = useCallback(
    (raw: number) => {
      const clamped = Math.max(min, Math.min(max, Math.round(raw)));
      onChange(clamped);
      setDraft(String(clamped));
    },
    [min, max, onChange],
  );

  const step = (delta: number) => {
    const draftNum = Number(draft);
    const base = Number.isFinite(draftNum) ? draftNum : value;
    commitValue(base + delta);
  };

  return (
    <div className="flex items-center gap-1.5 px-4 py-2.5">
      <label
        htmlFor={id}
        className="min-w-0 flex-1 truncate text-footnote font-medium text-text"
      >
        {label}
      </label>

      <div className="w-12 shrink-0">
        <Input
          id={id}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={(e) => {
            if (escapeRef.current) {
              escapeRef.current = false;
              setDraft(String(value));
              return;
            }
            const parsed = Number(e.currentTarget.value);
            if (Number.isFinite(parsed)) commitValue(parsed);
            else setDraft(String(value));
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.blur();
            } else if (e.key === "Escape") {
              e.preventDefault();
              escapeRef.current = true;
              e.currentTarget.blur();
            }
          }}
          aria-valuemin={min}
          aria-valuemax={max}
          className={cn(
            "h-8 px-2 text-center",
            "text-subheadline font-semibold tabular-nums",
          )}
        />
      </div>

      <HoldButton
        label={`Decrease ${label.toLowerCase()}`}
        disabled={value <= min}
        onTick={() => step(-1)}
      >
        <Minus size={14} strokeWidth={2.4} />
      </HoldButton>
      <HoldButton
        label={`Increase ${label.toLowerCase()}`}
        disabled={value >= max}
        onTick={() => step(1)}
      >
        <Plus size={14} strokeWidth={2.4} />
      </HoldButton>
    </div>
  );
};

/** Circular stepper button that keeps stepping while held. */
const HoldButton: React.FC<{
  label: string;
  disabled?: boolean;
  onTick: () => void;
  children: React.ReactNode;
}> = ({ label, disabled, onTick, children }) => {
  const timeoutRef = useRef<number | undefined>(undefined);
  const intervalRef = useRef<number | undefined>(undefined);
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;

  const stop = useCallback(() => {
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    if (intervalRef.current) window.clearInterval(intervalRef.current);
    timeoutRef.current = undefined;
    intervalRef.current = undefined;
  }, []);

  useEffect(() => stop, [stop]);

  const start = () => {
    if (disabledRef.current) return;
    onTick();
    timeoutRef.current = window.setTimeout(() => {
      intervalRef.current = window.setInterval(() => {
        if (disabledRef.current) {
          stop();
          return;
        }
        onTick();
      }, 80);
    }, 400);
  };

  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        start();
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onTick();
        }
      }}
      className={cn(
        "relative grid h-7 w-7 shrink-0 place-items-center rounded-full",
        "bg-surface-secondary text-text outline-none",
        "before:absolute before:-inset-2 before:rounded-full before:content-['']",
        "transition-colors duration-150",
        "hover:bg-hover active:bg-surface-secondary",
        "focus-visible:focus-ring",
        "disabled:cursor-not-allowed disabled:opacity-40",
        "disabled:hover:bg-surface-secondary",
      )}
    >
      {children}
    </button>
  );
};
