/** Only a platform admin can announce or create a tournament. */
export function isPlatformAdmin(role?: string | null) {
  return role === 'ADMIN';
}

export function adminCreateHref(query?: Record<string, string | null | undefined>) {
  const params = new URLSearchParams();
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value) params.set(key, value);
    }
  }
  const qs = params.toString();
  return qs ? `/tournaments/new?${qs}` : '/tournaments/announce';
}

export function createOrUpcomingHref(
  role?: string | null,
  query?: Record<string, string | null | undefined>,
) {
  return isPlatformAdmin(role) ? adminCreateHref(query) : '/#upcoming';
}
