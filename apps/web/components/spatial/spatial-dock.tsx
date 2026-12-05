'use client';

/* Adapted from Magic UI Dock - https://magicui.design/docs/components/dock (MIT License) */

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type HTMLMotionProps,
  type MotionValue,
} from 'motion/react';
import { cn } from '@/lib/utils';

const DEFAULT_ICON_SIZE = 38;
const DEFAULT_ICON_MAGNIFICATION = 52;
const DEFAULT_ICON_DISTANCE = 120;

interface SpatialDockContextValue {
  mouseX: MotionValue<number>;
  iconSize: number;
  iconMagnification: number;
  iconDistance: number;
  disableMagnification: boolean;
}

const SpatialDockContext = createContext<SpatialDockContextValue | null>(null);

export interface SpatialDockProps
  extends Omit<HTMLMotionProps<'nav'>, 'children'> {
  className?: string;
  iconSize?: number;
  iconMagnification?: number;
  iconDistance?: number;
  disableMagnification?: boolean;
  direction?: 'top' | 'middle' | 'bottom';
  ariaLabel?: string;
  children: React.ReactNode;
}

export const SpatialDock = React.forwardRef<HTMLElement, SpatialDockProps>(
  (
    {
      className,
      children,
      iconSize = DEFAULT_ICON_SIZE,
      iconMagnification = DEFAULT_ICON_MAGNIFICATION,
      iconDistance = DEFAULT_ICON_DISTANCE,
      disableMagnification = false,
      direction = 'middle',
      ariaLabel = 'Application dock',
      onMouseMove,
      onMouseLeave,
      ...props
    },
    ref,
  ) => {
    const mouseX = useMotionValue(Infinity);
    const prefersReducedMotion = useReducedMotion();
    const effectiveDisable = disableMagnification || Boolean(prefersReducedMotion);

    return (
      <SpatialDockContext.Provider
        value={{
          mouseX,
          iconSize,
          iconMagnification,
          iconDistance,
          disableMagnification: effectiveDisable,
        }}
      >
        <motion.nav
          ref={ref}
          aria-label={ariaLabel}
          onMouseMove={(event) => {
            if (!effectiveDisable) {
              mouseX.set(event.clientX);
            }
            onMouseMove?.(event);
          }}
          onMouseLeave={(event) => {
            mouseX.set(Infinity);
            onMouseLeave?.(event);
          }}
          className={cn(
            'sl-dock pointer-events-auto mx-auto flex w-max gap-1.5 rounded-2xl border px-2.5 py-1.5',
            direction === 'top' && 'items-start',
            direction === 'middle' && 'items-center',
            direction === 'bottom' && 'items-end',
            className,
          )}
          {...props}
        >
          {children}
        </motion.nav>
      </SpatialDockContext.Provider>
    );
  },
);

SpatialDock.displayName = 'SpatialDock';

export interface SpatialDockItemProps
  extends Omit<HTMLMotionProps<'button'>, 'children'> {
  label: string;
  icon?: React.ReactNode;
  children?: React.ReactNode;
  active?: boolean;
  open?: boolean;
  size?: number;
  magnification?: number;
  distance?: number;
  disableMagnification?: boolean;
  mouseX?: MotionValue<number>;
  className?: string;
}

export const SpatialDockItem = React.forwardRef<
  HTMLButtonElement,
  SpatialDockItemProps
>(
  (
    {
      label,
      icon,
      children,
      active = false,
      open = false,
      size,
      magnification,
      distance,
      disableMagnification,
      mouseX: mouseXProp,
      className,
      type = 'button',
      ...props
    },
    ref,
  ) => {
    const itemRef = useRef<HTMLButtonElement>(null);
    const dockContext = useContext(SpatialDockContext);
    const rawPrefersReducedMotion = useReducedMotion();
    const [mounted, setMounted] = useState(false);
    useEffect(() => {
      setMounted(true);
    }, []);
    const prefersReducedMotion = mounted && Boolean(rawPrefersReducedMotion);
    const fallbackMouseX = useMotionValue(Infinity);

    const resolvedSize = size ?? dockContext?.iconSize ?? DEFAULT_ICON_SIZE;
    const resolvedMagnification =
      magnification ??
      dockContext?.iconMagnification ??
      DEFAULT_ICON_MAGNIFICATION;
    const resolvedDistance =
      distance ?? dockContext?.iconDistance ?? DEFAULT_ICON_DISTANCE;
    const resolvedDisable =
      disableMagnification ??
      dockContext?.disableMagnification ??
      Boolean(prefersReducedMotion);
    const activeMouseX = mouseXProp ?? dockContext?.mouseX ?? fallbackMouseX;

    const distanceFromPointer = useTransform(activeMouseX, (val: number) => {
      if (!Number.isFinite(val)) return resolvedDistance + 1;
      const bounds = itemRef.current?.getBoundingClientRect() ?? {
        x: 0,
        width: resolvedSize,
      };
      return val - bounds.x - bounds.width / 2;
    });

    const targetSize = resolvedDisable ? resolvedSize : resolvedMagnification;

    const sizeTransform = useTransform(
      distanceFromPointer,
      [-resolvedDistance, 0, resolvedDistance],
      [resolvedSize, targetSize, resolvedSize],
    );

    const springSize = useSpring(sizeTransform, {
      mass: 0.1,
      stiffness: 150,
      damping: 12,
    });

    const setMergedRef = (node: HTMLButtonElement | null) => {
      itemRef.current = node;
      if (typeof ref === 'function') {
        ref(node);
      } else if (ref) {
        ref.current = node;
      }
    };

    return (
      <motion.button
        ref={setMergedRef}
        type={type}
        aria-label={label}
        title={label}
        aria-current={active ? 'page' : undefined}
        style={
          resolvedDisable
            ? { width: resolvedSize, height: resolvedSize }
            : { width: springSize, height: springSize }
        }
        whileTap={resolvedDisable ? undefined : { scale: 0.95 }}
        className={cn(
          'group/dock-item relative flex aspect-square shrink-0 cursor-pointer items-center justify-center rounded-xl border transition-colors duration-150',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current/55 focus-visible:ring-offset-1 focus-visible:ring-offset-transparent',
          active
            ? 'border-current/25 bg-current/12 opacity-100'
            : open
              ? 'border-current/10 bg-current/[0.05] opacity-85 hover:opacity-100'
              : 'border-transparent opacity-60 hover:bg-current/[0.06] hover:opacity-95',
          className,
        )}
        {...props}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none flex items-center justify-center text-current [&>svg]:h-[18px] [&>svg]:w-[18px] [&>svg]:stroke-[1.75]"
        >
          {icon ?? children}
        </span>

        {/* Accessible visual tooltip on hover / keyboard focus */}
        <span
          role="tooltip"
          className={cn(
            'sl-popover pointer-events-none absolute -top-8 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-md border px-2 py-0.5 text-[10.5px] font-medium opacity-0 shadow-sm',
            !prefersReducedMotion && 'transition-opacity duration-150',
            'group-hover/dock-item:opacity-100 group-focus-visible/dock-item:opacity-100',
          )}
        >
          {label}
        </span>

        {/* Subtle 3px active / open indicator dot */}
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute bottom-1 h-[3px] w-[3px] rounded-full',
            !prefersReducedMotion && 'transition-opacity duration-150',
            active
              ? 'bg-current opacity-95'
              : open
                ? 'bg-current opacity-45'
                : 'opacity-0',
          )}
        />
      </motion.button>
    );
  },
);

SpatialDockItem.displayName = 'SpatialDockItem';
