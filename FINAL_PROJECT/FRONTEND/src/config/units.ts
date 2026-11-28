export const AREA_M2 = {
  ha: 10000,
  acre: 4046.86,
  cent: 40.4686,
  guntha: 101.17,
  m2: 1,
} as const;

export type AreaUnit = keyof typeof AREA_M2;

export const UNIT_LABELS: Record<AreaUnit, string> = {
  ha: 'Hectares (ha)',
  acre: 'Acres',
  cent: 'Cents',
  guntha: 'Gunthas',
  m2: 'Sq. Metres (m²)',
};

export const areaInHa = (value: number, unit: AreaUnit): number => {
  if (!Number.isFinite(value) || value < 0) return 0;
  return (value * AREA_M2[unit]) / 10000;
};
