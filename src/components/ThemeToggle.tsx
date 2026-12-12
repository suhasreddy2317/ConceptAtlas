import React from 'react';
import { AnimatePresence, motion } from 'motion/react';

interface ThemeToggleProps {
  theme: 'dark' | 'light';
  onToggle: (origin: { x: number; y: number }) => void;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ theme, onToggle }) => {
  const isDark = theme === 'dark';

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    onToggle({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    });
  };

  return (
    <motion.button
      type="button"
      onClick={handleClick}
      whileTap={{ scale: 0.94 }}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className="group relative inline-flex items-center justify-center p-1.5 rounded-xl glass-card text-[#10243A] dark:text-slate-200 hover:border-[#08BFD2]/60 whitespace-nowrap shrink-0 overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08BFD2]"
    >
      {/* Animated Track with Sliding Orb */}
      <span
        className={`relative inline-flex items-center w-10 h-5 rounded-full p-0.5 transition-colors duration-700 ${
          isDark
            ? 'bg-slate-900/90 border border-cyan-500/35'
            : 'bg-cyan-500/18 border border-[rgba(8,191,210,0.42)]'
        }`}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 420, damping: 28 }}
          className={`flex items-center justify-center w-4 h-4 rounded-full shadow-sm ${
            isDark
              ? 'ml-auto bg-slate-800 text-cyan-300'
              : 'mr-auto bg-white text-amber-500'
          }`}
        >
          <AnimatePresence mode="wait" initial={false}>
            {isDark ? (
              <motion.svg
                key="moon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-2.5 h-2.5"
                initial={{ rotate: -90, scale: 0.4, opacity: 0 }}
                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                exit={{ rotate: 90, scale: 0.4, opacity: 0 }}
                transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
              >
                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
              </motion.svg>
            ) : (
              <motion.svg
                key="sun"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-2.5 h-2.5"
                initial={{ rotate: 90, scale: 0.4, opacity: 0 }}
                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                exit={{ rotate: -90, scale: 0.4, opacity: 0 }}
                transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
              >
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2" />
                <path d="M12 20v2" />
                <path d="m4.93 4.93 1.41 1.41" />
                <path d="m17.66 17.66 1.41 1.41" />
                <path d="M2 12h2" />
                <path d="M20 12h2" />
                <path d="m6.34 17.66-1.41 1.41" />
                <path d="m19.07 4.93-1.41 1.41" />
              </motion.svg>
            )}
          </AnimatePresence>
        </motion.span>
      </span>
    </motion.button>
  );
};
