export function normalizeCollegeDomain(value: string | undefined) {
  const domain = value?.trim().replace(/^@/, '').toLowerCase();
  if (!domain || domain.length > 253) return null;
  const labelPattern = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
  const labels = domain.split('.');
  return labels.length >= 2 && labels.every(label => labelPattern.test(label)) ? domain : null;
}

export function isAllowedCollegeEmail(email: string, configuredDomain: string | undefined) {
  const domain = normalizeCollegeDomain(configuredDomain);
  const normalizedEmail = email.trim().toLowerCase();
  const parts = normalizedEmail.split('@');
  return Boolean(domain && parts.length === 2 && parts[0] && parts[1] === domain);
}
