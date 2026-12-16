"use client";

// Derived from Phosphor Icons Translate Bold (MIT): separate 文 and A glyphs.
export function LanguageButton({
  chinese,
  onToggle,
  size = 15,
  className = "theme-button",
  style,
}: {
  chinese: boolean;
  onToggle: () => void;
  size?: number | string;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={chinese ? "Switch to English" : "切换到中文"}
      className={className}
      style={style}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 256 256"
        fill="currentColor"
        aria-hidden="true"
      >
        {chinese ? (
          <path
            transform="translate(-130 -96) scale(1.4)"
            d="M250.73,210.63l-56-112a12,12,0,0,0-21.46,0l-56,112a12,12,0,1,0,21.46,10.73L151.41,196h65.17l12.68,25.36a12,12,0,1,0,21.47-10.73ZM163.41,172,184,130.83,204.58,172Z"
          />
        ) : (
          <path
            transform="translate(-6 -10) scale(1.4)"
            d="M160,140a84.2,84.2,0,0,1-46-13.78A107.48,107.48,0,0,0,139.33,68H160a12,12,0,0,0,0-24H108V32a12,12,0,0,0-24,0V44H32a12,12,0,0,0,0,24h83.13A83.69,83.69,0,0,1,96,110.35,84,84,0,0,1,83.6,91a12,12,0,1,0-21.81,10A107.55,107.55,0,0,0,78,126.24,83.54,83.54,0,0,1,32,140a12,12,0,0,0,0,24,107.47,107.47,0,0,0,64-21.07A108.4,108.4,0,0,0,160,164a12,12,0,0,0,0-24Z"
          />
        )}
      </svg>
    </button>
  );
}

