import React, { useRef, useState } from 'react';

interface GlassTiltCardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}

export const GlassTiltCard: React.FC<GlassTiltCardProps> = ({
  children,
  className = '',
  onClick,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [transformStyle, setTransformStyle] = useState(
    'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)'
  );
  const [glarePos, setGlarePos] = useState({ x: 50, y: 50, visible: false });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotY = (px - 0.5) * 6;
    const rotX = (0.5 - py) * 6;

    setTransformStyle(
      `perspective(1000px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateY(-3px)`
    );
    setGlarePos({ x: px * 100, y: py * 100, visible: true });
  };

  const handlePointerLeave = () => {
    setTransformStyle('perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)');
    setGlarePos((prev) => ({ ...prev, visible: false }));
  };

  return (
    <div
      ref={cardRef}
      onClick={onClick}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{ transform: transformStyle }}
      className={`relative overflow-hidden rounded-2xl glass-surface will-change-transform ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      {/* Subtle cursor specular sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: glarePos.visible ? 1 : 0,
          background: `radial-gradient(300px circle at ${glarePos.x}% ${glarePos.y}%, rgba(8, 191, 210, 0.16), transparent 65%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
};
