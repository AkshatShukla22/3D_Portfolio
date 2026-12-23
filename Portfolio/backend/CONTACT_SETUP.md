# Contact email delivery

The public form posts to `/api/contact`. It reports success only after the mail
provider accepts the email, not merely after saving an inbox record.

1. Use either SMTP or Resend. For SMTP configure MAIL_HOST, MAIL_PORT,
   MAIL_SECURE, MAIL_USER, MAIL_PASS and MAIL_FROM on the server.
   Alternatively, create a Resend sending key and verify a sender domain.
2. Set `RESEND_API_KEY` and `CONTACT_FROM_EMAIL` on the backend
   using `.env.example` as a guide. Never put the key in a `VITE_` variable.
3. Set `FRONTEND_URL` to the actual frontend origin. Set the frontend's
   `VITE_API_BASE_URL` to the deployed backend API origin, then rebuild.
4. In Admin → Contact & Socials → Message Delivery, save a Recipient email.
   This private inbox receives form messages independently of the public Email
   link. Clearing the recipient disables the form. For existing profiles, the
   previous public email is prefilled until these settings are first saved.
   The legacy CONTACT_TO_EMAIL variable is no longer used.
   Blank entries are hidden. Phone/WhatsApp entries need the country code.
   The Display in hero checkbox controls only the hero; Contact and the footer
   show all configured entries. Instagram, GitHub and other social entries
   should contain full profile URLs. Custom links need a display label.
5. Restart the backend. Submit a real message, confirm arrival and test Reply:
   replies should go to the visitor, not to the sending address.

Without mail configuration the endpoint returns 503 and the UI offers direct email.
Provider acceptance is not proof of inbox delivery; check the provider dashboard
for bounces. No credentials are included in this implementation.

Contact requests have an 8 KB JSON limit, strict field validation, a honeypot and
a per-process IP limit of 5 attempts per 10 minutes. For multiple API instances,
configure a shared gateway limiter. Configure Express trust proxy only for your
actual trusted deployment proxy; do not blindly trust arbitrary forwarded IPs.

Messages also appear in the existing admin inbox when MongoDB is available.
Database persistence failure does not turn an already-sent email into a failed
submission. Keep server-side mail credentials and visitor messages private.

Email API reference: https://resend.com/docs/api-reference/emails/send-email
