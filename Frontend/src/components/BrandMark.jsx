const BrandMark = ({ className = 'w-7 h-7' }) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect width="32" height="32" rx="8" fill="currentColor" fillOpacity="0.14" />
    <path
      d="M9.5 16.5V15a6.5 6.5 0 0 1 13 0v1.5"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    <rect
      x="7.5"
      y="15.5"
      width="3.5"
      height="6"
      rx="1.5"
      stroke="currentColor"
      strokeWidth="1.9"
    />
    <rect
      x="21"
      y="15.5"
      width="3.5"
      height="6"
      rx="1.5"
      stroke="currentColor"
      strokeWidth="1.9"
    />
    <path
      d="M22.5 21.5v1a2.5 2.5 0 0 1-2.5 2.5h-2.5"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
    <circle cx="16" cy="25" r="1.75" fill="#D97706" />
  </svg>
);

export default BrandMark;
