import React from 'react';

interface NxBrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * Geometric vector adaptation of the uploaded Next FutureX circular NX monogram,
 * styled for dark HUD surfaces with an electric blue-to-cyan arc sweep.
 */
export const NxBrandMark: React.FC<NxBrandMarkProps> = ({ size = 40, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Next FutureX NX Emblem"
    >
      <defs>
        <linearGradient id="nxRingArc" x1="12" y1="12" x2="108" y2="108" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="55%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="54" fill="#061024" stroke="rgba(56, 189, 248, 0.25)" strokeWidth="2.5" />
      <path
        d="M 60 6 A 54 54 0 1 1 13.2 87"
        stroke="url(#nxRingArc)"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      {/* Top & bottom framing hairlines matching the uploaded brand monogram */}
      <line x1="28" y1="36" x2="92" y2="36" stroke="rgba(148, 163, 184, 0.55)" strokeWidth="1.4" />
      <line x1="28" y1="84" x2="92" y2="84" stroke="rgba(148, 163, 184, 0.55)" strokeWidth="1.4" />
      {/* Bold geometric N */}
      <path
        d="M32 76V44H39.5L53 63.5V44H60V76H52.5L39 56.5V76H32Z"
        fill="#F8FAFC"
      />
      {/* Segmented futuristic X matching the uploaded NX logo */}
      <path
        d="M66 44H74.5L88 76H79.5L66 44Z"
        fill="#38BDF8"
      />
      <path
        d="M80 44H88L82.2 55.5L77.5 49.2L80 44Z"
        fill="#F8FAFC"
      />
      <path
        d="M72.4 64.5L77 70.6L74.2 76H65.8L72.4 64.5Z"
        fill="#F8FAFC"
      />
    </svg>
  );
};

interface BrandVideoMedallionProps {
  sizeClass?: string;
}

/**
 * Displays the user's uploaded animated company logo video cleanly in a circular frame.
 */
export const BrandVideoMedallion: React.FC<BrandVideoMedallionProps> = ({
  sizeClass = 'w-20 h-20',
}) => {
  return (
    <div
      className={`relative rounded-full overflow-hidden border border-cyan-400/35 bg-white shrink-0 shadow-[0_0_24px_rgba(34,211,238,0.18)] ${sizeClass}`}
      title="Next FutureX Animated Company Logo"
    >
      <video
        src="/assets/aistudio/armaan_intragram_video_3d0d7117.mp4"
        autoPlay
        loop
        muted
        playsInline
        className="w-full h-full object-cover scale-105"
      />
    </div>
  );
};
