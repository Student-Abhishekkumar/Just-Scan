/**
 * Design tokens (formerly Paper themes; UI migrated to HeroUI
 * Native free core on 27 Dec 2026 — colours now live in
 * src/global.css as HeroUI/Uniwind CSS variables, light+dark).
 * Keep spacing/radius constants here for StyleSheet layout code.
 */
export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 48 } as const;
export const radius = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, round: 999 } as const;
export const touch = { min: 48 } as const;
