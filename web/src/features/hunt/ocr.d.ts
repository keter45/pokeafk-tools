export interface OcrFound {
  species?: { id: number | string; name: string };
  level?: number;
  nature?: number;
  ivs?: number[];
  ivChoices?: number[][];
  ivSlots?: number[][];
  shiny?: boolean;
  stats?: number[];
  power?: number;
  byPower?: boolean;
  powerMismatch?: boolean;
  moves?: string[];
  raw?: string;
}

export function recognizeHuntImage(blob: Blob, onStatus?: (message: string) => void): Promise<OcrFound>;
