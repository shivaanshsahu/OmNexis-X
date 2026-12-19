export type AdministrativeRegionType = 'STATE' | 'UNION_TERRITORY';

export interface WardEntry {
  /** Official ward/zone/borough code or number */
  number: string;
  /** Official ward/zone/borough name */
  name: string;
  /** Optional official locality or borough note */
  note?: string;
}

export interface VerifiedWardDataset {
  authorityId: string;
  authorityName: string;
  unitLabel: 'Ward' | 'Regional Ward Office' | 'Administrative Zone' | 'Ward (Borough)';
  sourceName: string;
  sourceUrl: string;
  lastVerified: string;
  wards: WardEntry[];
}

export interface MunicipalAuthority {
  id: string;
  name: string;
  type: 'Municipal Corporation' | 'Municipal Council' | 'Nagar Panchayat' | 'Cantonment Board' | 'Town Committee';
}

export interface IndianCity {
  name: string;
  authorities: MunicipalAuthority[];
}

export interface IndianDistrict {
  name: string;
  cities: IndianCity[];
}

export interface IndianState {
  code: string;
  name: string;
  type: AdministrativeRegionType;
  districts: IndianDistrict[];
}

export const WARD_UNAVAILABLE_MESSAGE =
  'Ward information currently unavailable. Please contact your local municipal authority.';
