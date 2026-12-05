import React from "react";

export const SettingButtonGroup: React.FC<{
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}> = ({ children, className = "", style }) => {
  const childrenArray = React.Children.toArray(children).filter(Boolean);
  return (
    <div className={`flex shrink-0 flex-col ${className}`} style={style}>
      {childrenArray.map((child, idx) => (
        <React.Fragment key={idx}>
          {child}
          {idx < childrenArray.length - 1 && (
            <div
              className="h-[0.5px]"
              style={{ backgroundColor: "var(--color-divider)" }}
            />
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

export const SettingRow: React.FC<{
  icon?: React.ReactNode;
  label: React.ReactNode;
  sublabel?: React.ReactNode;
  iconBg?: string;
  onClick?: (e: React.MouseEvent | React.KeyboardEvent) => void;
  right?: React.ReactNode;
  destructive?: boolean;
  className?: string;
  asLabel?: boolean;
  as?: "div" | "button" | "label" | "a";
  href?: string;
  target?: string;
  rel?: string;
}> = ({
  icon,
  label,
  sublabel,
  iconBg = "bg-primary/20 text-primary",
  onClick,
  right,
  destructive,
  className = "",
  asLabel,
  as,
  href,
  target,
  rel,
  ...rest
}) => {
  const Component = as || (asLabel ? "label" : onClick ? "button" : "div");
  const isBtn = Component === "button";
  const isAnchor = Component === "a";
  const hasHref = isAnchor && typeof href === "string" && href.length > 0;

  const syntheticButton = !isBtn && !hasHref && !!onClick;
  const isClickable = !!onClick || asLabel || isAnchor;

  return (
    <Component
      type={isBtn ? "button" : undefined}
      onClick={onClick}
      role={syntheticButton ? "button" : undefined}
      tabIndex={syntheticButton ? 0 : undefined}
      onKeyDown={
        syntheticButton
          ? (e: React.KeyboardEvent) => {
              // If a focusable child (e.g. the Toggle) owns the key, let it.
              if (e.target !== e.currentTarget) return;
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick?.(e);
              }
            }
          : undefined
      }
      {...(isAnchor ? { href, target, rel } : {})}
      className={`relative flex min-h-[3rem] w-full items-center gap-3.5 px-4 py-2 text-left transition-colors ${
        isClickable
          ? "cursor-pointer hover:bg-hover active:bg-black/5 dark:active:bg-white/5"
          : ""
      } ${destructive ? "text-red-500" : "text-text"} ${className}`}
      {...rest}
    >
      {icon && (
        <div
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-chip ${iconBg} shadow-sm`}
        >
          {icon}
        </div>
      )}
      <div className="min-w-0 flex-1 pr-2">
        <div
          className={`truncate text-subheadline font-medium ${
            destructive ? "text-red-500" : ""
          }`}
        >
          {label}
        </div>
        {sublabel && (
          <div
            className={`mt-0.5 line-clamp-2 text-footnote leading-snug ${
              destructive ? "text-red-500/60" : "text-muted"
            }`}
          >
            {sublabel}
          </div>
        )}
      </div>
      {right && <div className="flex shrink-0 items-center">{right}</div>}
    </Component>
  );
};
