"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

export interface SwipeAction {
  label: string;
  /** Screen-reader / test label, e.g. "Delete Pull biscuits". */
  ariaLabel: string;
  tone: "danger" | "primary";
  onClick: () => void;
}

const ACTION_W = 84;
const TONE = { danger: "bg-danger text-white", primary: "bg-primary text-primary-ink" };

/**
 * A list row you slide left to reveal buttons (like iPhone Mail). Uses touch events on
 * phones (once the finger moves sideways the row keeps the gesture; up/down still
 * scrolls the page) and mouse drags on computers. The buttons are real buttons behind
 * the row, so keyboard focus opens the row too.
 */
export function SwipeRow({ actions, children, className = "" }: { actions: SwipeAction[]; children: ReactNode; className?: string }) {
  const max = actions.length * ACTION_W;
  const [x, setX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const xRef = useRef(0);
  xRef.current = x;
  const moved = useRef(false);
  const rowRef = useRef<HTMLLIElement>(null);
  const slideRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = slideRef.current;
    if (!el) return;
    let s: { px: number; py: number; x: number; horizontal: boolean | null } | null = null;
    const begin = (px: number, py: number) => {
      s = { px, py, x: xRef.current, horizontal: null };
      moved.current = false;
    };
    // returns true while this is a sideways slide (so the caller can stop the page scrolling)
    const move = (px: number, py: number): boolean => {
      if (!s) return false;
      const dx = px - s.px;
      const dy = py - s.py;
      if (s.horizontal === null) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return false;
        s.horizontal = Math.abs(dx) > Math.abs(dy);
        if (s.horizontal) setDragging(true);
      }
      if (!s.horizontal) return false;
      moved.current = true;
      setX(Math.max(-max - 24, Math.min(0, s.x + dx)));
      return true;
    };
    const end = () => {
      const was = s?.horizontal;
      s = null;
      setDragging(false);
      if (was) setX((cur) => (cur < -max / 3 ? -max : 0));
    };

    const onTouchStart = (e: TouchEvent) => begin(e.touches[0]!.clientX, e.touches[0]!.clientY);
    const onTouchMove = (e: TouchEvent) => {
      if (move(e.touches[0]!.clientX, e.touches[0]!.clientY) && e.cancelable) e.preventDefault();
    };
    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0 || (e as MouseEvent & { sourceCapabilities?: { firesTouchEvents?: boolean } }).sourceCapabilities?.firesTouchEvents) return;
      begin(e.clientX, e.clientY);
      const mm = (ev: MouseEvent) => move(ev.clientX, ev.clientY);
      const mu = () => {
        end();
        window.removeEventListener("mousemove", mm);
        window.removeEventListener("mouseup", mu);
      };
      window.addEventListener("mousemove", mm);
      window.addEventListener("mouseup", mu);
    };
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    el.addEventListener("mousedown", onMouseDown);
    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", end);
      el.removeEventListener("mousedown", onMouseDown);
    };
  }, [max]);

  // tapping anywhere else closes an open row
  useEffect(() => {
    if (x === 0) return;
    const close = (e: Event) => {
      if (!rowRef.current?.contains(e.target as Node)) setX(0);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [x]);

  return (
    <li ref={rowRef} className={`relative overflow-hidden ${className}`}>
      <div className="absolute inset-y-0 right-0 flex">
        {actions.map((a) => (
          <button
            key={a.label}
            type="button"
            aria-label={a.ariaLabel}
            onFocus={() => setX(-max)}
            onClick={() => {
              setX(0);
              a.onClick();
            }}
            className={`flex items-center justify-center text-sm font-extrabold ${TONE[a.tone]}`}
            style={{ width: ACTION_W }}
          >
            {a.label}
          </button>
        ))}
      </div>
      <div
        ref={slideRef}
        data-swipe-row
        className={`relative bg-surface ${dragging ? "" : "transition-transform duration-200"}`}
        style={{ transform: `translateX(${x}px)`, touchAction: "pan-y" }}
        // a slide must not also tick the box / open the editor; a tap on an open row just closes it
        onClickCapture={(e) => {
          if (moved.current || x !== 0) {
            e.stopPropagation();
            e.preventDefault();
            moved.current = false;
            if (!dragging) setX(0);
          }
        }}
      >
        {children}
      </div>
    </li>
  );
}
