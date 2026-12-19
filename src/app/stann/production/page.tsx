"use client";
import { useEffect } from "react";

/** The Production step was removed; old links and bookmarks land on Today. */
export default function ProductionGone() {
  useEffect(() => {
    // a plain page replace (works the same with the GitHub Pages /blockcardsv2 prefix), never dropped like an early router call
    window.location.replace(window.location.pathname.replace(/\/stann\/production\/?$/, "/stann/"));
  }, []);
  return null;
}
