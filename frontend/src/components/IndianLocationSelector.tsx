import { useMemo } from 'react';
import { ExternalLink, Info, MapPin } from 'lucide-react';
import {
  INDIA_STATES_AND_UTS,
  WARD_UNAVAILABLE_MESSAGE,
  getAuthoritiesByCity,
  getCitiesByDistrict,
  getDistrictsByState,
  getVerifiedWardsByAuthorityId,
} from '../data/india';
import { SearchableSelect, type SelectOption } from './SearchableSelect';
import { useTheme } from '../context/ThemeContext';
import { cn } from '../utils/cn';

export interface IndianLocationValue {
  state: string;
  district: string;
  city: string;
  municipal_authority: string;
  authority_id: string;
  ward_number: string;
  ward_name: string;
}

interface IndianLocationSelectorProps {
  value: IndianLocationValue;
  onChange: (next: IndianLocationValue) => void;
  required?: boolean;
  errors?: Partial<Record<'state' | 'district' | 'city' | 'municipal_authority', string>>;
}

export function IndianLocationSelector({
  value,
  onChange,
  required = false,
  errors,
}: IndianLocationSelectorProps) {
  const { isDark } = useTheme();

  const stateOptions = useMemo<SelectOption[]>(
    () =>
      INDIA_STATES_AND_UTS.map((s) => ({
        value: s.name,
        label: s.name,
        badge: s.type === 'UNION_TERRITORY' ? 'UT' : 'State',
      })),
    [],
  );

  const districtOptions = useMemo<SelectOption[]>(() => {
    if (!value.state) return [];
    return getDistrictsByState(value.state).map((d) => ({
      value: d.name,
      label: d.name,
    }));
  }, [value.state]);

  const cityOptions = useMemo<SelectOption[]>(() => {
    if (!value.state || !value.district) return [];
    return getCitiesByDistrict(value.state, value.district).map((c) => ({
      value: c.name,
      label: c.name,
    }));
  }, [value.state, value.district]);

  const authorities = useMemo(() => {
    if (!value.state || !value.district || !value.city) return [];
    return getAuthoritiesByCity(value.state, value.district, value.city);
  }, [value.state, value.district, value.city]);

  const authorityOptions = useMemo<SelectOption[]>(
    () =>
      authorities.map((a) => ({
        value: a.id,
        label: a.name,
        badge: a.type,
      })),
    [authorities],
  );

  const resolvedAuthorityId = useMemo(() => {
    if (value.authority_id) return value.authority_id;
    const match = authorities.find((a) => a.name === value.municipal_authority);
    return match?.id ?? '';
  }, [authorities, value.authority_id, value.municipal_authority]);

  const wardDataset = useMemo(
    () => (resolvedAuthorityId ? getVerifiedWardsByAuthorityId(resolvedAuthorityId) : null),
    [resolvedAuthorityId],
  );

  const wardNumberOptions = useMemo<SelectOption[]>(() => {
    if (!wardDataset) return [];
    return wardDataset.wards.map((w) => ({
      value: w.number,
      label: `${wardDataset.unitLabel} ${w.number}`,
      sublabel: w.note ? `${w.name} — ${w.note}` : w.name,
    }));
  }, [wardDataset]);

  const wardNameOptions = useMemo<SelectOption[]>(() => {
    if (!wardDataset) return [];
    return wardDataset.wards.map((w) => ({
      value: w.name,
      label: w.name,
      badge: `${wardDataset.unitLabel} ${w.number}`,
      sublabel: w.note,
    }));
  }, [wardDataset]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <MapPin className={cn('h-4 w-4', isDark ? 'text-[#38BDF8]' : 'text-blue-600')} />
        <p className={cn('text-xs font-semibold tracking-wide uppercase', isDark ? 'text-[#C6D3EA]' : 'text-slate-700')}>
          Indian Administrative Location
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <SearchableSelect
          id="loc-state"
          label="State / Union Territory"
          required={required}
          value={value.state}
          options={stateOptions}
          placeholder="Select State or UT"
          searchPlaceholder="Search all 28 States & 8 UTs..."
          error={errors?.state}
          onChange={(state) =>
            onChange({
              state,
              district: '',
              city: '',
              municipal_authority: '',
              authority_id: '',
              ward_number: '',
              ward_name: '',
            })
          }
        />

        <SearchableSelect
          id="loc-district"
          label="District"
          required={required}
          value={value.district}
          options={districtOptions}
          disabled={!value.state}
          placeholder={value.state ? 'Select District' : 'Select State first'}
          searchPlaceholder="Search districts..."
          error={errors?.district}
          onChange={(district) =>
            onChange({
              ...value,
              district,
              city: '',
              municipal_authority: '',
              authority_id: '',
              ward_number: '',
              ward_name: '',
            })
          }
        />

        <SearchableSelect
          id="loc-city"
          label="City / Town"
          required={required}
          value={value.city}
          options={cityOptions}
          disabled={!value.district}
          placeholder={value.district ? 'Select City' : 'Select District first'}
          searchPlaceholder="Search cities..."
          error={errors?.city}
          onChange={(city) => {
            const nextAuthorities = getAuthoritiesByCity(value.state, value.district, city);
            const autoAuth = nextAuthorities.length === 1 ? nextAuthorities[0] : null;
            onChange({
              ...value,
              city,
              municipal_authority: autoAuth ? autoAuth.name : '',
              authority_id: autoAuth ? autoAuth.id : '',
              ward_number: '',
              ward_name: '',
            });
          }}
        />

        <SearchableSelect
          id="loc-authority"
          label="Municipal Corporation / Authority"
          required={required}
          value={resolvedAuthorityId}
          options={authorityOptions}
          disabled={!value.city}
          placeholder={value.city ? 'Select Municipal Authority' : 'Select City first'}
          searchPlaceholder="Search municipal authority..."
          error={errors?.municipal_authority}
          onChange={(authId, opt) =>
            onChange({
              ...value,
              authority_id: authId,
              municipal_authority: opt?.label ?? '',
              ward_number: '',
              ward_name: '',
            })
          }
        />
      </div>

      {/* Ward Selection or Honest Unavailable Notice */}
      {resolvedAuthorityId && !wardDataset ? (
        <div
          role="status"
          className={cn(
            'flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs',
            isDark
              ? 'border-amber-400/30 bg-amber-500/10 text-amber-100'
              : 'border-amber-200 bg-amber-50 text-amber-900',
          )}
        >
          <Info className={cn('mt-0.5 h-4 w-4 shrink-0', isDark ? 'text-amber-300' : 'text-amber-600')} />
          <div>
            <p className="font-medium">{WARD_UNAVAILABLE_MESSAGE}</p>
            <p className={cn('mt-0.5 text-[11px]', isDark ? 'text-amber-200/80' : 'text-amber-800/80')}>
              You can still complete your registration safely using your complete residential address and PIN code. We never display unverified or fabricated ward names.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <SearchableSelect
              id="loc-ward-number"
              label={wardDataset ? `${wardDataset.unitLabel} Number` : 'Ward Number'}
              value={value.ward_number}
              options={wardNumberOptions}
              disabled={!resolvedAuthorityId || !wardDataset}
              placeholder={resolvedAuthorityId ? `Select ${wardDataset?.unitLabel ?? 'Ward'} Number` : 'Select Authority first'}
              searchPlaceholder="Search ward number or locality..."
              onChange={(wardNumber) => {
                const match = wardDataset?.wards.find((w) => w.number === wardNumber);
                onChange({
                  ...value,
                  ward_number: wardNumber,
                  ward_name: match?.name ?? '',
                });
              }}
            />

            <SearchableSelect
              id="loc-ward-name"
              label={wardDataset ? `${wardDataset.unitLabel} Name` : 'Ward Name'}
              value={value.ward_name}
              options={wardNameOptions}
              disabled={!resolvedAuthorityId || !wardDataset}
              placeholder={resolvedAuthorityId ? `Select ${wardDataset?.unitLabel ?? 'Ward'} Name` : 'Select Authority first'}
              searchPlaceholder="Search official ward name..."
              onChange={(wardName) => {
                const match = wardDataset?.wards.find((w) => w.name === wardName);
                onChange({
                  ...value,
                  ward_number: match?.number ?? '',
                  ward_name: wardName,
                });
              }}
            />
          </div>

          {wardDataset && (
            <div className={cn('flex flex-wrap items-center justify-between gap-2 text-[11px]', isDark ? 'text-[#94A6C8]' : 'text-slate-500')}>
              <span>
                Showing {wardDataset.wards.length} official entries from <strong>{wardDataset.sourceName}</strong> (verified {wardDataset.lastVerified}).
              </span>
              <a
                href={wardDataset.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cn('inline-flex items-center gap-1 font-medium hover:underline', isDark ? 'text-[#38BDF8]' : 'text-blue-600')}
              >
                Verify Portal <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
