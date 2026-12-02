"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** The Production step was removed; old links and bookmarks land on Today. */
export default function ProductionGone() {
  const router = useRouter();
  useEffect(() => router.replace("/stann"), [router]);
  return null;
}
