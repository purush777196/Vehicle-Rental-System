export const SAFETY_FEATURES = [
  'ABS', 'Airbags', 'ADAS', 'Traction Control', 'Stability Control', 'ISOFIX',
  'Parking Sensors', 'Rear Camera', '360 Camera', 'Blind Spot Monitoring',
  'Switchable ABS', 'Cornering ABS', 'ABS + 6 Airbags', 'LaneWatch',
] as const;

export function isSafetyFeature(feature: string): boolean {
  return SAFETY_FEATURES.some(item => item === feature);
}
