/** How finely the models are stored: places to 1/65,536 of a part, directions to about 0.03 degrees. */
export const PACKING = { level: 'high', quantizePosition: 16, quantizeNormal: 12, quantizeTexcoord: 16, quantizeColor: 8, quantizeGeneric: 10 } as const;
