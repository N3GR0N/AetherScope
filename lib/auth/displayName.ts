import type { AuthUser } from './types';

const NEUTRAL_DISPLAY_NAME_FALLBACK = 'Operador';

/**
 * Resuelve el nombre visible del usuario:
 * 1. Nombre de usuario guardado si existe
 * 2. Parte local del correo electrónico (antes de "@")
 * 3. Fallback neutro ("Operador")
 */
export function getDisplayName(user?: AuthUser | null): string {
  if (!user) return NEUTRAL_DISPLAY_NAME_FALLBACK;

  const savedName = user.displayName?.trim() || user.username?.trim();
  if (savedName) {
    return savedName;
  }

  const email = user.email?.trim();
  if (email) {
    const atIndex = email.indexOf('@');
    const localPart = (atIndex > 0 ? email.slice(0, atIndex) : atIndex === 0 ? '' : email).trim();
    if (localPart) {
      return localPart;
    }
  }

  return NEUTRAL_DISPLAY_NAME_FALLBACK;
}
