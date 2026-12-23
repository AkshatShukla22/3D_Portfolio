export async function sendContactMessage(payload, signal) {
  const base = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/$/, '');
  const response = await fetch(`${base}/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.emailSent !== true) {
    if (response.status === 429) throw new Error('Too many messages. Please wait a few minutes or email me directly.');
    if (response.status === 400) throw new Error('Please check your name, email and message, then try again.');
    if (response.status === 503) throw new Error('The message service is currently unavailable. Please use a direct contact link.');
    throw new Error('Your email could not be sent. Please try again or use the direct email link.');
  }
}
