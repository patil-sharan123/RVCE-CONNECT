import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireMember: vi.fn(),
  redirect: vi.fn((path: string) => {
    throw new Error(`REDIRECT:${path}`);
  }),
}));

vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));
vi.mock('@/lib/auth', () => ({ requireMember: mocks.requireMember }));

import Dashboard from '../src/app/dashboard/page';

describe('post-login dashboard routing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends a complete student directly to alumni search', async () => {
    mocks.requireMember.mockResolvedValue({
      profile: { role: 'student', profile_completed: true, department: 'Engineering', graduation_year: 2026 },
    });

    await expect(Dashboard()).rejects.toThrow('REDIRECT:/student/alumni-network');
  });

  it('requires an incomplete student to finish onboarding first', async () => {
    mocks.requireMember.mockResolvedValue({
      profile: { role: 'student', profile_completed: false, department: null, graduation_year: null },
    });

    await expect(Dashboard()).rejects.toThrow('REDIRECT:/onboarding/student');
  });

  it('routes alumni to their dashboard after profile completion', async () => {
    mocks.requireMember.mockResolvedValue({
      profile: { role: 'alumni', profile_completed: true, department: 'Engineering', graduation_year: 2018 },
    });

    await expect(Dashboard()).rejects.toThrow('REDIRECT:/alumni/dashboard');
  });
});
