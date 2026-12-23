import { describe, expect, it } from "vitest";
import {
  generateConstellationAvatarSvg,
  generateRandomSeed,
} from "@/lib/auth/avatarGenerator";

describe("DiceBear Constellation Avatar", () => {
  it("genera exactamente el mismo SVG para la misma semilla", () => {
    const svgA = generateConstellationAvatarSvg("OP-TEST42", { size: 112 });
    const svgB = generateConstellationAvatarSvg("OP-TEST42", { size: 112 });

    expect(svgA).toContain("<svg");
    expect(svgA).toBe(svgB);
  });

  it("genera SVGs distintos para semillas distintas", () => {
    const svgA = generateConstellationAvatarSvg("OP-ALFA11");
    const svgB = generateConstellationAvatarSvg("OP-BETA22");

    expect(svgA).not.toBe(svgB);
  });

  it("genera semillas aleatorias con formato OP-XXXXXX", () => {
    const seed = generateRandomSeed();
    expect(seed).toMatch(/^OP-[A-Z2-9]{6}$/);
  });

  it("solo incluye animación cuando animated es true", () => {
    const staticSvg = generateConstellationAvatarSvg("OP-TEST42", { animated: false });
    const animatedSvg = generateConstellationAvatarSvg("OP-TEST42", { animated: true });

    expect(animatedSvg).toContain("@keyframes");
    expect(staticSvg).not.toContain("@keyframes");
  });
});
