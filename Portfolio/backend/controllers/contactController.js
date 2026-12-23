import Contact from '../models/Contact.js';
import Hero from '../models/Hero.js';
import { resolveContactRecipient } from '../utils/contactLinks.js';
import { sendContactEmail, mailDeliveryConfigured } from '../services/contactEmail.js';
import { validateContact } from '../utils/contactValidation.js';

// @desc    Submit contact message
// @route   POST /api/contact
// @access  Public
export const submitContact = async (req, res) => {
  try {
    const value = validateContact(req.body);
    if (!value) return res.status(400).json({ success: false, message: 'Please check your name, email, subject and message.' });
    if (!mailDeliveryConfigured()) {
      return res.status(503).json({ success: false, message: 'Email delivery is not configured. Please email directly.' });
    }
    // Recipient comes exclusively from the saved admin configuration, never
    // from the public request (which would turn this into an open mail relay).
    const profile = await Hero.findOne().select('name contactLinks contactRecipientEmail').lean();
    const recipient = resolveContactRecipient(profile);
    if (!recipient) return res.status(503).json({ success: false, message: 'Contact email is not configured. Please use another contact method.' });
    await sendContactEmail({ ...value, recipient, ownerName: profile?.name });
    // Preserve the admin inbox, but a database failure must not report a sent
    // email as failed and encourage duplicate delivery on retry.
    if (Contact.db.readyState === 1) {
      void Contact.create(value).catch(() => {
        console.error('[Contact] Email sent, but inbox persistence failed.');
      });
    } else {
      console.error('[Contact] Email sent; database unavailable for inbox persistence.');
    }

    res.status(201).json({
      success: true,
      emailSent: true,
      message: 'Your message has been sent. Thank you.',
    });
  } catch {
    // Do not expose provider responses, credentials, or recipient details.
    res.status(502).json({ success: false, message: 'Email could not be sent. Please try again later or email directly.' });
  }
};

// @desc    Get all contact submissions
// @route   GET /api/contact
// @access  Private/Admin
export const getContacts = async (req, res, next) => {
  try {
    const contacts = await Contact.find().sort({ createdAt: -1 });
    res.json({
      success: true,
      count: contacts.length,
      data: contacts,
    });
  } catch (error) {
    next(error);
  }
};
