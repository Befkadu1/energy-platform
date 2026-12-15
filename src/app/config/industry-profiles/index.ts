import { IndustryProfile } from '../../models/industry-profile.model';
import { CEMENT_PROFILE } from './cement.profile';

/** Register additional industries (steel, textile, food…) here. */
export const INDUSTRY_PROFILES: Record<string, IndustryProfile> = {
  [CEMENT_PROFILE.id]: CEMENT_PROFILE,
};

export function industryProfile(id: string): IndustryProfile {
  const profile = INDUSTRY_PROFILES[id];
  if (!profile) {
    throw new Error(`Unknown industry profile: ${id}`);
  }
  return profile;
}
