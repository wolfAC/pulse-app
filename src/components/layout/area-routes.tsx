"use client";

import type { ReactNode } from "react";
import { useSelectedLayoutSegment } from "next/navigation";

interface AreaRoutesProps {
  /** The area's own screen, shown behind an add or edit page that was not opened from it. */
  screen: ReactNode;
  children: ReactNode;
  modal: ReactNode;
}

/** An area's routes: its screen, with the add and edit pages as pop-ups over it however they were opened. */
export function AreaRoutes({ screen, children, modal }: AreaRoutesProps) {
  const isPopUpPage = useSelectedLayoutSegment() !== null;
  // A pop-up that replaced such a page (the finance chooser does this) takes its place.
  const hasModal = useSelectedLayoutSegment("modal") !== null;
  return (
    <>
      {isPopUpPage && screen}
      {!(isPopUpPage && hasModal) && children}
      {modal}
    </>
  );
}
