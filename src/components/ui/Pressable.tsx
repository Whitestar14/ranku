import React from "react";
import { motion, type HTMLMotionProps } from "motion/react";
import { cn } from "@/utils";
import { motion as motionPreset } from "@/lib/motion";

/** motion retypes `onDrag` and `onPanStart`, which conflicts with the DOM props. */
export interface PressableProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  "ref" | "children"
> {
  children?: React.ReactNode;
  scale?: number;
}

/** A button that compresses slightly while pressed. */
export const Pressable = React.forwardRef<HTMLButtonElement, PressableProps>(
  ({ children, className, scale = 0.97, disabled, ...props }, ref) => (
    <motion.button
      ref={ref}
      type="button"
      disabled={disabled}
      whileTap={disabled ? undefined : { scale }}
      transition={motionPreset.snappy}
      className={cn(
        "focus-visible:focus-ring outline-none disabled:pointer-events-none disabled:opacity-40",
        className,
      )}
      {...(props as unknown as HTMLMotionProps<"button">)}
    >
      {children}
    </motion.button>
  ),
);

Pressable.displayName = "Pressable";
