"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";

import type { HeroStageProps } from "./HeroStage.types";

export function HeroStage({ children }: HeroStageProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, 82]);
  const scale = useTransform(scrollYProgress, [0, 1], [1, 0.93]);
  const rotate = useTransform(scrollYProgress, [0, 1], [0, 1.5]);

  return <motion.div ref={ref} className="hero-visual" style={reducedMotion ? undefined : { y, scale, rotate }}>
    {children}
  </motion.div>;
}
