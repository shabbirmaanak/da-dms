// PLACEHOLDER GLYPHS. Regenerate this folder from the al-Rayhaanat SF Symbols catalogue:
//   python3 design/theme/icons/build.py icon-map.json components/icons
// (design/theme/icons lives in Daeratul-Aqeeq/core-module, which was not reachable when
// this app was scaffolded). Names match icon-map.json so no call site changes.
// Size with a class (className="size-4"); glyphs take fill: currentColor.

const G = ({ d, className, label }) => (
  <svg viewBox="0 0 24 24" className={`icon ${className || ''}`} aria-hidden={label ? undefined : true} role={label ? 'img' : undefined} aria-label={label} fill="currentColor">
    <path d={d} fillRule="evenodd" clipRule="evenodd" />
  </svg>
);

export const Apps = (p) => <G {...p} d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6zM5.5 5.5v3h3v-3zM15.5 5.5v3h3v-3zM5.5 15.5v3h3v-3zM15.5 15.5v3h3v-3z" />;
export const Inbox = (p) => <G {...p} d="M4 5h16l1 9v5H3v-5zM5.3 6.5 4.5 13.5H9a3 3 0 0 0 6 0h4.5l-.8-7z" />;
export const DocPlus = (p) => <G {...p} d="M6 3h8l4 4v6h-1.5V8H13V4.5H7.5v15H12V21H6zM17 14h1.5v2.5H21V18h-2.5v2.5H17V18h-2.5v-1.5H17z" />;
export const Doc = (p) => <G {...p} d="M6 3h8l4 4v14H6zM7.5 4.5v15h9V8H13V4.5zM9 11h6v1.5H9zm0 3h6v1.5H9z" />;
export const Tracker = (p) => <G {...p} d="M3 5h18v14H3zm1.5 1.5v11h15v-11zM6 8.5h2v2H6zm3.5.25h8.5v1.5H9.5zM6 13h2v2H6zm3.5.25h8.5v1.5H9.5z" />;
export const Scan = (p) => <G {...p} d="M3 3h6v1.5H4.5V9H3zm12 0h6v6h-1.5V4.5H15zM3 15h1.5v4.5H9V21H3zm16.5 0H21v6h-6v-1.5h4.5zM8 8h3v3H8zm5 0h3v3h-3zm-5 5h3v3H8zm5 0h3v3h-3z" />;
export const Archive = (p) => <G {...p} d="M3 4h18v5h-1v11H4V9H3zm1.5 1.5v2h15v-2zM5.5 9v9.5h13V9zM9 11h6v1.5H9z" />;
export const Settings = (p) => <G {...p} d="M10.5 2h3l.5 2.6 1.9.8 2.2-1.5 2.1 2.1-1.5 2.2.8 1.9L22 10.5v3l-2.6.5-.8 1.9 1.5 2.2-2.1 2.1-2.2-1.5-1.9.8-.5 2.5h-3l-.5-2.6-1.9-.8-2.2 1.5-2.1-2.1 1.5-2.2-.8-1.9L2 13.5v-3l2.6-.5.8-1.9-1.5-2.2 2.1-2.1 2.2 1.5 1.9-.8zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />;
export const Check = (p) => <G {...p} d="m9.5 15.4 9-9 1.1 1.1-10.1 10.1L4.4 12.5l1.1-1.1z" />;
export const Back = (p) => <G {...p} d="M15.5 4.5 8 12l7.5 7.5-1.1 1.1L5.8 12l8.6-8.6z" />;
export const Print = (p) => <G {...p} d="M7 3h10v4h3v9h-3v5H7v-5H4V7h3zm1.5 1.5V7h7V4.5zM5.5 8.5v6H7V13h10v1.5h1.5v-6zM8.5 14.5v5h7v-5z" />;
export const ChevronDown = (p) => <G {...p} d="m4.5 8.5 1.1-1.1L12 13.8l6.4-6.4 1.1 1.1L12 16z" />;
