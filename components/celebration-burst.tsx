'use client';

import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

const PARTICLES = [
  { x: -72, y: -48, rotate: -35, color: 'bg-emerald-500', size: 'h-2.5 w-2.5' },
  { x: -46, y: -74, rotate: 20, color: 'bg-sky-500', size: 'h-2 w-2' },
  { x: -14, y: -82, rotate: -15, color: 'bg-amber-400', size: 'h-2.5 w-2.5' },
  { x: 18, y: -78, rotate: 40, color: 'bg-emerald-400', size: 'h-2 w-2' },
  { x: 54, y: -64, rotate: -25, color: 'bg-sky-400', size: 'h-2.5 w-2.5' },
  { x: 76, y: -38, rotate: 30, color: 'bg-amber-400', size: 'h-2 w-2' },
  { x: -66, y: 12, rotate: 15, color: 'bg-sky-500', size: 'h-2 w-2' },
  { x: 68, y: 16, rotate: -40, color: 'bg-emerald-500', size: 'h-2 w-2' },
  { x: -34, y: -32, rotate: 60, color: 'bg-teal-400', size: 'h-1.5 w-1.5' },
  { x: 36, y: -30, rotate: -55, color: 'bg-sky-300', size: 'h-1.5 w-1.5' },
];

export function CelebrationBurst({ activeKey }: { activeKey: string }) {
  const prefersReducedMotion = useReducedMotion();
  if (prefersReducedMotion) return null;

  return (
    <div
      key={activeKey}
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-1/2 z-20 flex items-center justify-center overflow-visible"
    >
      {PARTICLES.map((p, idx) => (
        <motion.span
          key={idx}
          initial={{ opacity: 1, x: 0, y: 0, scale: 0.4, rotate: 0 }}
          animate={{
            opacity: [1, 1, 0],
            x: p.x,
            y: p.y,
            scale: [0.4, 1.15, 0.7],
            rotate: p.rotate,
          }}
          transition={{
            duration: 0.75,
            ease: [0.16, 1, 0.3, 1],
          }}
          className={`absolute rounded-sm ${p.size} ${p.color}`}
        />
      ))}
    </div>
  );
}
