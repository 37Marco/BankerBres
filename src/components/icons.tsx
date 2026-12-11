import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

const Icon = ({ children, ...props }: IconProps) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...props}>
    {children}
  </svg>
);

export const ArrowUpIcon = (props: IconProps) => <Icon {...props}><path d="m5 15 7-7 7 7" /></Icon>;
export const ArrowDownIcon = (props: IconProps) => <Icon {...props}><path d="m5 9 7 7 7-7" /></Icon>;
export const CheckIcon = (props: IconProps) => <Icon {...props}><path d="m5 12 4 4L19 6" /></Icon>;
export const CopyIcon = (props: IconProps) => <Icon {...props}><rect x="8" y="8" width="11" height="11" rx="1" /><path d="M16 8V5H5v11h3" /></Icon>;
export const FullscreenIcon = (props: IconProps) => <Icon {...props}><path d="M8 3H3v5M16 3h5v5M21 16v5h-5M3 16v5h5" /></Icon>;
export const MenuIcon = (props: IconProps) => <Icon {...props}><path d="M4 7h16M4 12h16M4 17h16" /></Icon>;
export const PauseIcon = (props: IconProps) => <Icon {...props}><path d="M8 5v14M16 5v14" /></Icon>;
export const PlayIcon = (props: IconProps) => <Icon {...props}><path d="m8 5 11 7-11 7Z" /></Icon>;
export const SignalIcon = (props: IconProps) => <Icon {...props}><path d="M5 16.5a10 10 0 0 1 14 0M8.5 13a5 5 0 0 1 7 0M12 19h.01" /></Icon>;
export const SoundIcon = (props: IconProps) => <Icon {...props}><path d="M11 5 6 9H3v6h3l5 4Z" /><path d="M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12" /></Icon>;
export const SpeechIcon = (props: IconProps) => <Icon {...props}><path d="M4 5h16v11H9l-5 4V5Z" /><path d="M8 9h8M8 12h5" /></Icon>;
export const CloseIcon = (props: IconProps) => <Icon {...props}><path d="m6 6 12 12M18 6 6 18" /></Icon>;
