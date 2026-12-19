import type { MissionNote } from "@/lib/notes";

export interface ObservedObjectSummary {
  id: string;
  name: string;
  categoryLabel: string;
  constellation: string;
  distance: string;
  formation: string;
  detectedElements: string[];
  sizeDisplay: string;
  raDeg: number;
  decDeg: number;
  fovDeg: number;
  notes: MissionNote[];
}
