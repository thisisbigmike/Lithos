import { ICON_PATHS, type IconName } from "./icon-paths";

export type { IconName };

type IconProps = {
  name: IconName;
  size?: number;
  className?: string;
  // Icons are decorative by default; pass a label when the icon stands alone.
  label?: string;
};

export function Icon({ name, size = 20, className, label }: IconProps) {
  return (
    <svg
      className={`ck-ico${className ? ` ${className}` : ""}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      // Keep the stroke near 1.5px on screen at small sizes.
      style={size <= 16 ? { strokeWidth: 2.25 } : undefined}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      // Static markup from icon-paths.ts, never user input.
      dangerouslySetInnerHTML={{ __html: ICON_PATHS[name] }}
    />
  );
}
