"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { MotionConfig, motion } from "framer-motion";
import { Navbar } from "@/components/Home/Navbar/page";

const HIDE_NAVBAR_ROUTES = [
  "/dashboard",
  "/studio",
  "/cad",
  "/text-to-3d",
  "/models",
  "/history",
  "/settings",
];

export function LayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const normalizedPath = pathname.toLowerCase();
  const hideNavbar = HIDE_NAVBAR_ROUTES.some(
    (route) =>
      normalizedPath === route || normalizedPath.startsWith(`${route}/`),
  );

  return (
    <MotionConfig reducedMotion="user">
      {!hideNavbar && (
        <Navbar defaultDark={false} defaultActive={0} sound={false} />
      )}
      <motion.main
        key={pathname}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className={
          hideNavbar
            ? "flex min-h-0 w-full flex-1 flex-col overflow-hidden"
            : "flex-1 pb-24 md:pb-0 md:pt-20"
        }
      >
        {children}
      </motion.main>
    </MotionConfig>
  );
}
