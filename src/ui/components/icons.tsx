/** Stroke icons copied from the design boards. All decorative (aria-hidden). */
type P = { size?: number; color?: string; style?: Record<string, string | number> };
const svg = (size: number, children: preact.ComponentChildren, extra: Record<string, unknown> = {}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" {...extra}>{children}</svg>
);
export const GearIcon = ({ size = 20 }: P) => svg(size, <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>);
export const TuneIcon = () => svg(22, <path d="M9 3v7a3 3 0 0 0 6 0V3M12 13v8" />);
export const ChordsIcon = () => svg(22, <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M4 9h16M4 15h16M10 3v18M14 3v18" /></>);
export const PracticeIcon = () => svg(22, <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M9 2h6" /></>);
export const FlipIcon = () => svg(14, <path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4" />);
export const ArrowRight = () => svg(16, <path d="M5 12h14M13 6l6 6-6 6" />, { 'stroke-width': 2.5 });
export const ChevronLeft = ({ size = 18 }: P) => svg(size, <path d="M15 6l-6 6 6 6" />);
export const ChevronRight = ({ size = 18 }: P) => svg(size, <path d="M9 6l6 6-6 6" />);
export const RefreshIcon = ({ size = 22, color = 'currentColor' }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} stroke-width="2" aria-hidden="true" style={{ flexShrink: 0 }}><path d="M20 12a8 8 0 1 1-3-6.2M20 4v5h-5" /></svg>
);
export const MicIcon = ({ size = 18, slash = false }: P & { slash?: boolean }) => svg(size, <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" />{slash && <path d="M4 4l16 16" />}</>);
export const StopIcon = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" /></svg>;
export const PlayIcon = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" /></svg>;
export const PauseIcon = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>;
export const CheckIcon = ({ size = 18 }: P) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#9AD1AC" stroke-width="2" aria-hidden="true" style={{ flexShrink: 0 }}><path d="M20 6 9 17l-5-5" /></svg>;
export const ExternalIcon = () => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#EDEBE6" stroke-width="2" aria-hidden="true"><path d="M7 17L17 7M7 7h10v10" /></svg>;
