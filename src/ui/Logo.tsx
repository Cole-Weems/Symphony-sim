export function Logo({size = 24, radius = 7}: {size?: number; radius?: number}) {
  return <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx={radius} fill="#6637db"/>
    <path d="M24 8H11L6 15H26L21 23H8" stroke="#fff" strokeWidth="3" fill="none"/>
    <path d="M13 19L18 11" stroke="#35d7ff" strokeWidth="3"/>
  </svg>;
}
