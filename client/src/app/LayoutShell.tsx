"use client";

import React from "react";
import { usePathname } from "next/navigation";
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
    <>
      {!hideNavbar && (
        <Navbar defaultDark={false} defaultActive={0} sound={false} />
      )}
      <main
        className={
          hideNavbar
            ? "flex min-h-0 w-full flex-1 flex-col overflow-hidden"
            : "flex-1 pb-24 md:pb-0 md:pt-20"
        }
      >
        {children}
      </main>
    </>
  );
}
