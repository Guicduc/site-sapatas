export function Arrow({ angle = 0 }) {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      style={{ transform: `rotate(${angle}deg)` }}>
      <path d="M4 12h16m-7-7 7 7-7 7" />
    </svg>
  );
}

const paths = {
  ruler: <path d="M2 16 16 2l6 6L8 22zM6 12l3 3m0-6 2 2m1-5 3 3" />,
  shield: <path d="m12 2 8 3v6q0 7-8 11-8-4-8-11V5zM8 12l3 3 5-6" />,
  box: <path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10m-4-17 9 5" />,
  clock: <><circle cx="12" cy="12" r="9.5" /><path d="M12 6v6l4 2" /></>,
  payment: <><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20M6 15h4" /></>
};

export function Icon({ name, size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}
