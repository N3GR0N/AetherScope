/**
 * AetherScope - Celestial Avatar Generator (DiceBear Constellation)
 * Genera avatares deterministas con el estilo Constellation sobre fondo oscuro del sistema.
 */

import { useMemo } from "react";
import { Avatar, Style } from "@dicebear/core";
import constellationDefinition from "@dicebear/styles/constellation.json";

const constellationStyle = new Style(constellationDefinition);

export function generateRandomSeed(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let result = "OP-";
  for (let i = 0; i < 6; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

export interface ConstellationAvatarOptions {
  size?: number;
  animated?: boolean;
  idRandomization?: boolean;
}

export function generateConstellationAvatarSvg(
  seed: string,
  { size = 96, animated = false, idRandomization = false }: ConstellationAvatarOptions = {}
): string {
  const avatar = new Avatar(constellationStyle, {
    seed: seed || "aetherscope-default",
    size,
    backgroundColor: ["0c0d0f"],
    animation: animated,
    idRandomization,
  });
  return avatar.toString();
}

export interface CelestialAvatarProps {
  seed: string;
  size?: number;
  className?: string;
  animated?: boolean;
}

export function CelestialAvatar({
  seed,
  size = 96,
  className = "",
  animated = false,
}: CelestialAvatarProps) {
  const dataUri = useMemo(() => {
    const avatar = new Avatar(constellationStyle, {
      seed: seed || "aetherscope-default",
      size,
      backgroundColor: ["0c0d0f"],
      animation: animated,
    });
    return avatar.toDataUri();
  }, [seed, size, animated]);

  return (
    // eslint-disable-next-line @next/next/no-img-element -- Data URI SVG generado localmente por DiceBear
    <img
      src={dataUri}
      alt=""
      width={size}
      height={size}
      aria-hidden="true"
      className={`shrink-0 select-none rounded-full ${className}`}
    />
  );
}
