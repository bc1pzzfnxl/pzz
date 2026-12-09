declare module "text-to-svg" {
  export type TextToSVGOptions = {
    x?: number;
    y?: number;
    fontSize?: number;
    anchor?: string;
    letterSpacing?: number;
    tracking?: number;
    kerning?: boolean;
    attributes?: Record<string, string>;
  };

  export type TextToSVGMetrics = {
    x: number;
    y: number;
    baseline: number;
    width: number;
    height: number;
    ascender: number;
    descender: number;
  };

  export default class TextToSVG {
    static loadSync(file: string, options?: unknown): TextToSVG;
    getSVG(text: string, options?: TextToSVGOptions): string;
    getPath(text: string, options?: TextToSVGOptions): string;
    getD(text: string, options?: TextToSVGOptions): string;
    getMetrics(text: string, options?: TextToSVGOptions): TextToSVGMetrics;
  }
}
