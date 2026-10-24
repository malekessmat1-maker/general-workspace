"use client";

import { m, type Variants } from "motion/react";
import type { ReactNode } from "react";

const EASE = [0.16, 1, 0.3, 1] as const;

/** Scroll-triggered fade/lift. Motion's reducedMotion="user" disables the movement. */
export function Reveal({ children, delay = 0, className, as = "div" }: { children: ReactNode; delay?: number; className?: string; as?: "div" | "li" | "section" }) {
  const Comp = m[as];
  return (
    <Comp
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={{ duration: 0.8, delay, ease: EASE }}
    >
      {children}
    </Comp>
  );
}

const group: Variants = { hidden: {}, show: (stagger: number) => ({ transition: { staggerChildren: stagger, delayChildren: 0.05 } }) };
const item: Variants = {
  hidden: { opacity: 0, y: 34, rotateX: 10, scale: 0.98 },
  show: { opacity: 1, y: 0, rotateX: 0, scale: 1, transition: { duration: 0.9, ease: EASE } },
};

/**
 * A list whose items rise into place one after another (with a slight 3D tip) the first time it
 * scrolls into view. Children must be `RevealItem`s. Content is always in the DOM, so screen
 * readers and in-page search see it before the animation runs.
 */
export function RevealGroup({ children, className, as = "ul", stagger = 0.07 }: { children: ReactNode; className?: string; as?: "ul" | "div" | "ol"; stagger?: number }) {
  const Comp = m[as];
  return (
    <Comp className={className} variants={group} custom={stagger} initial="hidden" whileInView="show" viewport={{ once: true, margin: "0px 0px -8% 0px" }}>
      {children}
    </Comp>
  );
}

export function RevealItem({ children, className, as = "li" }: { children: ReactNode; className?: string; as?: "li" | "div" }) {
  const Comp = m[as];
  return (
    <Comp className={className} variants={item} style={{ transformPerspective: 900 }}>
      {children}
    </Comp>
  );
}
