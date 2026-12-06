"use client";
import { createContext, useContext, useState } from "react";
import { camTransform, type Cam } from "@/lib/broadcast";

type Box = { x: number; y: number; w: number; h: number };

/** The play being drawn asks the stage to look at the ball. */
export const CamCtx = createContext<(c: Cam | null) => void>(() => {});
export const useCam = () => useContext(CamCtx);
/** How many field units the screen shows across, so a play can frame itself and size its banner. */
export const ViewCtx = createContext<number>(120);
export const useViewW = () => useContext(ViewCtx);

/**
 * Wraps a field or court in a camera: transform + opacity only, so it stays smooth on iPhone.
 * vb is the window the screen shows; content is the whole drawing (the full field) when the window is smaller;
 * base is where the camera rests between plays (portrait full screen follows the ball).
 */
export function CamStage({ vb, content, base, children }: { vb: Box; content?: Box; base?: Cam | null; children: React.ReactNode }) {
  const [cam, setCam] = useState<Cam | null>(null);
  const on = cam ?? base ?? null;
  return (
    <CamCtx.Provider value={setCam}>
      <ViewCtx.Provider value={vb.w}>
        <g className="cam-stage" data-zoom={cam ? cam.s : undefined} style={{ transform: camTransform(on, vb, content ?? vb), transition: "transform 650ms cubic-bezier(.3,.7,.2,1)", willChange: "transform" }}>
          {children}
        </g>
      </ViewCtx.Provider>
    </CamCtx.Provider>
  );
}
