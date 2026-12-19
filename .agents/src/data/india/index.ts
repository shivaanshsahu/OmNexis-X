import { INDIA_STATES_AND_UTS } from './statesAndCities';
import { VERIFIED_WARD_DATASETS } from './verifiedWards';
import {
  WARD_UNAVAILABLE_MESSAGE,
  type IndianCity,
  type IndianDistrict,
  type IndianState,
  type MunicipalAuthority,
  type VerifiedWardDataset,
} from './types';

export { INDIA_STATES_AND_UTS, VERIFIED_WARD_DATASETS, WARD_UNAVAILABLE_MESSAGE };
export type {
  IndianCity,
  IndianDistrict,
  IndianState,
  MunicipalAuthority,
  VerifiedWardDataset,
};

export const INDIAN_MOBILE_RE = /^(\+91[-\s]?)?[6-9]\d{9}$/;
export const INDIAN_PIN_RE = /^[1-9]\d{5}$/;

export function isValidIndianMobile(value: string): boolean {
  return INDIAN_MOBILE_RE.test(value.trim());
}

export function isValidIndianPin(value: string): boolean {
  return INDIAN_PIN_RE.test(value.trim());
}

export function getStateByName(stateName: string): IndianState | undefined {
  return INDIA_STATES_AND_UTS.find((s) => s.name === stateName);
}

export function getDistrictsByState(stateName: string): IndianDistrict[] {
  return getStateByName(stateName)?.districts ?? [];
}

export function getCitiesByDistrict(stateName: string, districtName: string): IndianCity[] {
  return getDistrictsByState(stateName).find((d) => d.name === districtName)?.cities ?? [];
}

export function getAuthoritiesByCity(
  stateName: string,
  districtName: string,
  cityName: string,
): MunicipalAuthority[] {
  return getCitiesByDistrict(stateName, districtName).find((c) => c.name === cityName)?.authorities ?? [];
}

export function getVerifiedWardsByAuthorityId(authorityId: string): VerifiedWardDataset | null {
  return VERIFIED_WARD_DATASETS[authorityId] ?? null;
}

export function getVerifiedAuthorityCount(): number {
  return Object.keys(VERIFIED_WARD_DATASETS).length;
}
