declare module 'vanta/dist/vanta.net.min' {
  interface VantaEffect {
    destroy: () => void;
    resize?: () => void;
  }
  interface VantaNetOptions {
    el: HTMLElement;
    THREE: unknown;
    mouseControls?: boolean;
    touchControls?: boolean;
    gyroControls?: boolean;
    minHeight?: number;
    minWidth?: number;
    scale?: number;
    scaleMobile?: number;
    color?: number;
    backgroundColor?: number;
    points?: number;
    maxDistance?: number;
    spacing?: number;
    showDots?: boolean;
  }
  const VantaNet: (options: VantaNetOptions) => VantaEffect;
  export default VantaNet;
}

declare module 'vanta/dist/vanta.halo.min' {
  interface VantaEffect {
    destroy: () => void;
    resize?: () => void;
  }
  interface VantaHaloOptions {
    el: HTMLElement;
    THREE: unknown;
    mouseControls?: boolean;
    touchControls?: boolean;
    gyroControls?: boolean;
    minHeight?: number;
    minWidth?: number;
    baseColor?: number;
    backgroundColor?: number;
    amplitudeFactor?: number;
    xOffset?: number;
    yOffset?: number;
    size?: number;
  }
  const VantaHalo: (options: VantaHaloOptions) => VantaEffect;
  export default VantaHalo;
}
