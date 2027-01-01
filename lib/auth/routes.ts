/** Where a visitor should go instead of `path`, or null to let them through. */
export function redirectFor(path: string, signedIn: boolean): '/login' | '/' | null {
  const onLogin = path === '/login'
  if (signedIn) return onLogin ? '/' : null
  return onLogin ? null : '/login'
}
