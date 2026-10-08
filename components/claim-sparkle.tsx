"use client";
import { DotLottieReact } from "@lottiefiles/dotlottie-react";
export function ClaimSparkle({ active }: { active: boolean }) { return active ? <div className="claim-sparkle"><DotLottieReact src="/claim-sparkle.json" autoplay loop style={{ width: 76, height: 76 }} /></div> : null; }
