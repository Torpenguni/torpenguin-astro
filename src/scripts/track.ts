// Sends one named event to GA4. Does nothing until the visitor has accepted cookies,
// because gtag only exists after that. Never pass names, emails or other personal data.
export function track(name: string, params: Record<string, string> = {}) {
  (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag?.('event', name, params);
}
