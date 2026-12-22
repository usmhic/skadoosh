/**
 * Usernames nobody can take: profiles and portfolios live at `/:username`, so these would collide
 * with top-level routes in apps/web/src/app or with names people would mistake for official ones.
 * Add a name here whenever a new top-level route is added.
 */
export const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  // Top-level routes
  'api',
  'auth',
  'creator',
  'explore',
  'how-it-works',
  'inbox',
  'kudos',
  'licenses',
  'portfolio',
  'profile',
  'projects',
  'read',
  'settings',
  'studio',
  'travel',
  'welcome',
  // Redirected or retired routes
  'circles',
  'trips',
  // Names that would look official
  'admin',
  'app',
  'assets',
  'blog',
  'docs',
  'edit',
  'help',
  'marketing',
  'skaddosh',
  'skadoosh',
  'support',
  'www',
]);
