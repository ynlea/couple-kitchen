import { HealthCyclePainLevel } from '@prisma/client'

export function mapLegacyPainLevelToVNext (painLevel: number | null): HealthCyclePainLevel | null {
  if (painLevel === null) return null
  if (painLevel === 0) return HealthCyclePainLevel.none
  if (painLevel >= 1 && painLevel <= 3) return HealthCyclePainLevel.mild
  if (painLevel >= 4 && painLevel <= 6) return HealthCyclePainLevel.moderate
  if (painLevel >= 7 && painLevel <= 8) return HealthCyclePainLevel.severe
  if (painLevel >= 9 && painLevel <= 10) return HealthCyclePainLevel.extreme
  return null
}
