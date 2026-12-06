"use client";
import { createContext, useContext, useState } from "react";
import { camTransform, type Cam } from "@/lib/broadcast";

/** The play being drawn asks the stage to look at the ball. */
export const CamCtx = createContext<(c: Cam | null) => void>(() => {});
export const useCam = () => useContext(CamCtx);

/** Wraps a field or court in a camera: transform + opacity only, so it stays smooth on iPhone. */
export function CamStage({ vb, children }: { vb: { x: number; y: number; w: number; h: number }; children: React.ReactNode }) {
  const [cam, setCam] = useState<Cam | null>(null);
  return (
    <CamCtx.Provider value={setCam}>
      <g className="cam-stage" data-zoom={cam ? cam.s : undefined} style={{ transform: camTransform(cam, vb), transition: "transform 650ms cubic-bezier(.3,.7,.2,1)", willChange: "transform" }}>
        {children}
      </g>
    </CamCtx.Provider>
  );
}
