import { describe, expect, it } from 'vitest';
import { isAllowedCollegeEmail, normalizeCollegeDomain } from '../src/lib/auth-policy';

describe('college email policy', () => {
  it('normalizes the configured domain and allows an exact domain match', () => {
    expect(normalizeCollegeDomain(' @RVCE.edu.in ')).toBe('rvce.edu.in');
    expect(isAllowedCollegeEmail(' Student@RVCE.edu.in ', 'rvce.edu.in')).toBe(true);
  });

  it('rejects subdomains, lookalikes, malformed domains, and missing configuration', () => {
    expect(isAllowedCollegeEmail('student@sub.rvce.edu.in', 'rvce.edu.in')).toBe(false);
    expect(isAllowedCollegeEmail('student@rvce.edu.in.attacker.example', 'rvce.edu.in')).toBe(false);
    expect(isAllowedCollegeEmail('student@rvce.edu.in@attacker.example', 'rvce.edu.in')).toBe(false);
    expect(normalizeCollegeDomain('rvce..edu.in')).toBeNull();
    expect(isAllowedCollegeEmail('student@rvce.edu.in', undefined)).toBe(false);
  });
});
