declare module 'qrcode' {
  export interface QRCodeToDataURLOptions {
    type?: string;
    margin?: number;
    scale?: number;
    width?: number;
    color?: {
      dark?: string;
      light?: string;
    };
    errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
  }
  export function toDataURL(text: string, options?: QRCodeToDataURLOptions): Promise<string>;
  export function toString(text: string, options?: { type?: 'svg' | 'utf8'; margin?: number }): Promise<string>;
}
