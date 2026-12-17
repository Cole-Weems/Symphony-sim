export function Logo({size = 24, radius = 4}: {size?: number; radius?: number}) {
  return <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx={radius} fill="#b53e19"/>
    <path d="M24 8H11L6 15H26L21 23H8" stroke="#fff" strokeWidth="3" fill="none"/>
    <path d="M13 19L18 11" stroke="#ffc390" strokeWidth="3"/>
  </svg>;
}
