import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number | string };
function IconFrame({ size = 24, className = '', children, ...props }: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={'pavilion-icon ' + className}
      {...props}
    >
      {children}
    </svg>
  );
}
/** Three coordinated, two-tone symbols; other existing icons stay unchanged. */
export function Trophy(props: IconProps) {
  return (
    <IconFrame {...props}>
      <path d="M7 3.5h10v5a5 5 0 0 1-10 0Z" fill="#e6bd7640" />
      <path d="M7 5H4v2.5A3.5 3.5 0 0 0 7.6 11M17 5h3v2.5a3.5 3.5 0 0 1-3.6 3.5M12 13.5v4M9.5 17.5h5L16 21H8Z" />
      <path
        d="m12 5.5.8 1.7 1.9.3-1.4 1.3.3 1.9-1.6-.9-1.6.9.3-1.9-1.4-1.3 1.9-.3Z"
        fill="#dbb779"
        stroke="#c79c58"
        strokeWidth={0.65}
      />
    </IconFrame>
  );
}
export function Feather(props: IconProps) {
  return (
    <IconFrame {...props}>
      <path d="M5.5 17.5C5 12 9 5 18.5 2.5c2 8.5-3.5 14-10 14.5Z" fill="#c79c582a" />
      <path d="m3 21 13-13M8 16l.3-5M11.3 12.7l.2-5M11.5 12.5l5-1M6 21h12" />
    </IconFrame>
  );
}
export function BookOpen(props: IconProps) {
  return (
    <IconFrame
      {...props}
      style={{
        width: typeof props.size === 'number' ? props.size * 1.12 : 27,
        height: typeof props.size === 'number' ? props.size * 1.12 : 27,
        ...props.style,
      }}
    >
      <path
        d="M12 6c-2.5-2-6.5-2-9.5-1v14c3.2-1 6.6-.8 9.5 1 2.9-1.8 6.3-2 9.5-1V5c-3-1-7-1-9.5 1Z"
        fill="#e6bd761a"
      />
      <path d="M12 6v14M5.5 8c1.3-.2 2.3 0 3.5.5M5.5 11c1.3-.2 2.3 0 3.5.5M15 11.5c1.2-.5 2.2-.7 3.5-.5" />
      <path d="M16 4.5V10l1.4-1 1.4 1V4.4" fill="#dbb779" stroke="#c79c58" strokeWidth={0.8} />
    </IconFrame>
  );
}
