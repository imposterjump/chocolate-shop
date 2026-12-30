const LINE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

const DRAWINGS = {
  // the official shape of the Central Bank, no font has it
  dirham: {
    box: '769 383 384.53 334.44',
    path: (
      <path
        fill="currentColor"
        d="M1150.52 540.18L1153.53 543.02L1153.53 534.41C1153.53 515.45 1140.25 500.02 1123.91 500.02L1097.81 500.03C1079.55 423.93 1017.32 383 924.76 383C865.81 383 858.24 383 802.42 383C802.42 383 819.18 397.09 819.18 441.44L819.18 500.06L788.31 500.07C782.31 500.07 776.68 497.75 772.01 493.36L769 490.53L769 499.14C769 518.1 782.29 533.53 798.62 533.53L819.18 533.52L819.18 566.96L788.31 566.97C782.31 566.97 776.68 564.65 772.01 560.27L769 557.43L769 566.03C769 584.99 782.29 600.41 798.62 600.41L819.18 600.4L819.18 661.61C819.18 704.71 802.42 717.43 802.42 717.43L924.76 717.44C1020.23 717.44 1080.47 676.22 1098.03 600.37L1134.22 600.36C1140.22 600.36 1145.85 602.68 1150.52 607.06L1153.53 609.9L1153.53 601.29C1153.53 582.34 1140.25 566.92 1123.91 566.92L1102.84 566.92C1103.2 561.48 1103.39 555.91 1103.39 550.2C1103.39 544.49 1103.19 538.92 1102.81 533.48L1134.22 533.48C1140.22 533.48 1145.85 535.8 1150.52 540.18M869.31 399.74L920.45 399.74C989.25 399.74 1029.1 430.22 1041 500.04L869.31 500.06L869.31 399.74M920.89 700.73L869.31 700.73L869.31 600.4L1040.89 600.37C1029.77 663.56 993.98 698.93 920.89 700.73M1044.81 550.22C1044.81 555.94 1044.68 561.51 1044.43 566.93L869.31 566.96L869.31 533.52L1044.43 533.49C1044.68 538.89 1044.81 544.46 1044.81 550.22"
      />
    ),
  },
  back: {
    box: '0 0 24 24',
    path: <path {...LINE} strokeWidth="1.75" d="M19.500 12h-15M10.500 6l-6 6 6 6" />,
  },
  cross: {
    box: '0 0 24 24',
    path: <path {...LINE} strokeWidth="1.75" d="m6 6 12 12M18 6 6 18" />,
  },
  menu: {
    box: '0 0 24 24',
    path: <path stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" d="M4 9h16M4 15.500h11" />,
  },
  warn: {
    box: '0 0 24 24',
    path: (
      <g fill="none" stroke="currentColor" strokeLinecap="round">
        <circle cx="12" cy="12" r="9" strokeWidth="1.75" />
        <path strokeWidth="2" d="M12 7.500v5.500M12 16.500v.01" />
      </g>
    ),
  },
  pause: {
    box: '0 0 16 16',
    path: <path fill="none" stroke="currentColor" strokeWidth="1.5" d="M5.500 3.500v9M10.500 3.500v9" />,
  },
  // The marks of Google and Apple have to keep their own shapes and colours
  google: {
    box: '0 0 48 48',
    path: (
      <>
        <path
          fill="#EA4335" // rule-ok: the colours of Google
          d="M24 9.5c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z"
        />
        <path
          fill="#4285F4" // rule-ok: the colours of Google
          d="M46.980 24.550c0-1.570-.150-3.090-.380-4.550H24v9.020h12.940c-.580 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z"
        />
        <path
          fill="#FBBC05" // rule-ok: the colours of Google
          d="M10.530 28.590c-.480-1.450-.760-2.990-.760-4.590s.270-3.140.760-4.590l-7.980-6.190C.920 16.460 0 20.120 0 24c0 3.880.920 7.540 2.560 10.780l7.970-6.190z"
        />
        <path
          fill="#34A853" // rule-ok: the colours of Google
          d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z"
        />
      </>
    ),
  },
  apple: {
    box: '0 0 24 24',
    path: (
      <path
        fill="currentColor"
        d="M12.152 6.896c-.948 0-2.415-1.078-3.960-1.040-2.040.027-3.910 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.090 1.013 1.454 2.208 3.090 3.792 3.039 1.520-.065 2.090-.987 3.935-.987 1.831 0 2.350.987 3.960.948 1.637-.026 2.676-1.480 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.220-4.857-.026-3.040 2.480-4.494 2.597-4.559-1.429-2.090-3.623-2.324-4.390-2.376-2-.156-3.675 1.090-4.610 1.090zM15.530 3.830c.843-1.012 1.400-2.427 1.245-3.830-1.207.052-2.662.805-3.532 1.818-.780.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"
      />
    ),
  },
  // How an order stands, in the admin
  new: { box: '0 0 16 16', path: <circle cx="8" cy="8" r="5" fill="currentColor" /> },
  preparing: {
    box: '0 0 16 16',
    path: (
      <>
        <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="2" />
        <path fill="currentColor" d="M8 2a6 6 0 0 1 0 12z" />
      </>
    ),
  },
  way: {
    box: '0 0 16 16',
    path: <path {...LINE} d="M2 8h11M9 4l4 4-4 4" />,
  },
  done: {
    box: '0 0 16 16',
    path: <path {...LINE} d="m3 8.500 3.500 3.500L13 4.500" />,
  },
  lens: {
    box: '0 0 16 16',
    path: (
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        d="M12 7A5 5 0 1 1 2 7a5 5 0 0 1 10 0m-1.500 3.500L14 14"
      />
    ),
  },
  play: {
    box: '0 0 16 16',
    path: (
      <path fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" d="M5 3.500 12 8l-7 4.500z" />
    ),
  },
};

export type Drawing = keyof typeof DRAWINGS;

/** Every small drawing once per page, in the root layout. Icon points at them, so a price does not carry its own copy. */
export function Drawings() {
  return (
    <svg aria-hidden="true" className="absolute size-0">
      {Object.entries(DRAWINGS).map(([name, { box, path }]) => (
        <symbol key={name} id={`draw-${name}`} viewBox={box}>
          {path}
        </symbol>
      ))}
    </svg>
  );
}
