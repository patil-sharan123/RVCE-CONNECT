import { z } from 'zod';
export const connectionRequestSchema = z.object({
  type: z.enum(['connection', 'mentorship']),
  purpose: z.string().trim().min(3).max(120),
  message: z.string().trim().min(20).max(1500),
});

const optionalText = (max: number) => z.preprocess(
  value => value == null || (typeof value === 'string' && value.trim() === '') ? null : value,
  z.string().trim().max(max).nullable(),
);

function safeHttpsUrl(value: string | null, allowedHosts?: string[]) {
  if (value === null) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password &&
      (!allowedHosts || allowedHosts.some(host => url.hostname === host || url.hostname.endsWith(`.${host}`)));
  } catch {
    return false;
  }
}

const optionalUrl = (allowedHosts?: string[]) => z.preprocess(
  value => value == null || (typeof value === 'string' && value.trim() === '') ? null : value,
  z.string().trim().max(2048).url().nullable(),
).refine(value => safeHttpsUrl(value, allowedHosts), 'Enter a valid HTTPS URL.');

const optionalEmail = z.preprocess(
  value => value == null || (typeof value === 'string' && value.trim() === '') ? null : value,
  z.string().trim().max(254).email().nullable(),
);

const optionalPhone = z.preprocess(
  value => value == null || (typeof value === 'string' && value.trim() === '') ? null : value,
  z.string().trim().min(5).max(40).regex(/^[+0-9() .-]+$/).nullable(),
).refine(value => value === null || /[0-9]/.test(value), 'Enter a valid phone number.');

export const profileSchema = z.object({
  full_name: z.string().trim().min(1, 'Full name is required.').max(120),
  department: z.string().trim().min(1, 'Course or department is required.').max(120),
  graduation_year: z.coerce.number().int().min(1960).max(2100),
  profile_photo_url: optionalUrl(),
  directory_visible: z.boolean().default(true),
  student_skills: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  career_interests: z.array(z.string().trim().min(1).max(100)).max(20).default([]),
  short_intro: optionalText(1000),
  company_name: optionalText(120),
  job_title: optionalText(120),
  professional_domain: optionalText(100),
  skills: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  experience_years: z.preprocess(value => value === '' || value === null || value === undefined ? null : value,
    z.coerce.number().int().min(0).max(70).nullable()),
  bio: optionalText(2000),
  linkedin_url: optionalUrl(['linkedin.com']),
  github_url: optionalUrl(['github.com']),
  professional_email: optionalEmail,
  phone_number: optionalPhone,
  show_linkedin: z.boolean().default(false),
  show_github: z.boolean().default(false),
  show_email: z.boolean().default(false),
  show_phone: z.boolean().default(false),
  mentorship_available: z.boolean().default(false),
});

export const profileReportSchema = z.object({
  target_user_id: z.string().uuid(),
  reason: z.string().trim().min(10, 'Please describe the issue in at least 10 characters.').max(1000),
});

export const signupSchema = z.object({
  full_name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254).transform(value => value.toLowerCase()),
  password: z.string().min(8).max(128),
  role: z.enum(['student', 'alumni']),
});

export const emailSchema = z.object({
  email: z.string().trim().email().max(254).transform(value => value.toLowerCase()),
});

export const passwordResetSchema = z.object({
  password: z.string().min(8).max(128),
});

const optionalQueryText = (maximum: number) => z.preprocess(
  value => value === null || value === '' ? undefined : value,
  z.string().trim().max(maximum).optional(),
);

export const alumniSearchSchema = z.object({
  company: optionalQueryText(120),
  course: optionalQueryText(120),
  graduation_year: z.preprocess(value => value === null || value === '' ? undefined : value,
    z.coerce.number().int().min(1960).max(2100).optional()),
  domain: optionalQueryText(100),
  job_title: optionalQueryText(120),
  skill: optionalQueryText(60),
  page: z.preprocess(value => value === null || value === '' ? 1 : value,
    z.coerce.number().int().min(1).max(100000)),
  page_size: z.preprocess(value => value === null || value === '' ? 12 : value,
    z.coerce.number().int().min(1).max(50)),
  sort: z.preprocess(value => value === null || value === '' ? 'name_asc' : value,
    z.enum(['name_asc', 'name_desc', 'year_desc'])),
});

export const connectionCreateSchema = connectionRequestSchema.extend({
  alumni_id: z.string().uuid(),
});

export const requestListSchema = z.object({
  page: z.preprocess(value => value === null || value === '' ? 1 : value,
    z.coerce.number().int().min(1).max(100000)),
  page_size: z.preprocess(value => value === null || value === '' ? 20 : value,
    z.coerce.number().int().min(1).max(50)),
  status: z.preprocess(value => value === null || value === '' ? undefined : value,
    z.enum(['pending', 'accepted', 'declined', 'withdrawn']).optional()),
});

export const requestDecisionSchema = z.object({
  decision: z.enum(['accepted', 'declined', 'withdraw']),
});

export const blockUserSchema = z.object({
  user_id: z.string().uuid(),
});

export const conversationListSchema = z.object({
  page: z.preprocess(value => value === null || value === '' ? 1 : value,
    z.coerce.number().int().min(1).max(100000)),
  page_size: z.preprocess(value => value === null || value === '' ? 20 : value,
    z.coerce.number().int().min(1).max(50)),
});

export const conversationCreateSchema = z.object({
  user_id: z.string().uuid(),
});

export const messageHistorySchema = z.object({
  before: z.preprocess(value => value === null || value === '' ? undefined : value,
    z.string().datetime({ offset: true }).optional()),
  page_size: z.preprocess(value => value === null || value === '' ? 50 : value,
    z.coerce.number().int().min(1).max(100)),
});

export const messageCreateSchema = z.object({
  body: z.string().trim().min(1).max(4000),
});

export const opportunityListSchema = z.object({
  page: z.preprocess(value => value === null || value === '' ? 1 : value,
    z.coerce.number().int().min(1).max(100000)),
  page_size: z.preprocess(value => value === null || value === '' ? 12 : value,
    z.coerce.number().int().min(1).max(50)),
  type: z.preprocess(value => value === null || value === '' ? undefined : value,
    z.enum(['internship', 'job', 'referral', 'event', 'mentorship']).optional()),
});

export const opportunityCreateSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(160),
  opportunity_type: z.enum(['internship', 'job', 'referral', 'event', 'mentorship']),
  description: z.string().trim().min(20, 'Description must be at least 20 characters.').max(4000),
  application_url: optionalUrl(),
  deadline: z.preprocess(
    value => value == null || (typeof value === 'string' && value.trim() === '') ? null : value,
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid deadline.').nullable(),
  ),
});

export const notificationListSchema = z.object({
  page: z.preprocess(value => value === null || value === '' ? 1 : value,
    z.coerce.number().int().min(1).max(100000)),
  page_size: z.preprocess(value => value === null || value === '' ? 20 : value,
    z.coerce.number().int().min(1).max(50)),
});

export const reportSubmitSchema = z.object({
  target_user_id: z.string().uuid().optional(),
  opportunity_id: z.string().uuid().optional(),
  message_id: z.string().uuid().optional(),
  reason: z.string().trim().min(10).max(1000),
}).refine(value => [value.target_user_id, value.opportunity_id, value.message_id].filter(Boolean).length === 1, {
  message: 'Choose exactly one profile, opportunity, or message to report.',
});

export const adminAlumniDecisionSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
});

export const adminOpportunityDecisionSchema = z.object({
  decision: z.enum(['published', 'rejected']),
});

export const adminReportDecisionSchema = z.object({
  status: z.enum(['reviewed', 'dismissed']),
});

export const adminUserStatusSchema = z.object({
  status: z.enum(['active', 'suspended']),
});
