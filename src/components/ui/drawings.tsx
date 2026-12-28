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
