import Hero from '../models/Hero.js';
import { validateContactLinks, validateRecipientEmail, resolveContactRecipient } from '../utils/contactLinks.js';

// @desc    Get hero section data
// @route   GET /api/hero
// @access  Public
export const getHero = async (req, res) => {
  try {
    let hero = await Hero.findOne();
    if (!hero) {
      // Seed default hero configuration document if none exists
      hero = await Hero.create({});
    } else {
      let modified = false;
      if (!hero.titles || hero.titles.length === 0) {
        hero.titles = [hero.title || 'SOFTWARE DEVELOPER'];
        modified = true;
      }
      if ((hero.firstName == null || hero.lastName == null) && hero.name) {
        const parts = hero.name.trim().split(/\s+/);
        if (hero.firstName == null) hero.firstName = parts[0] || '';
        if (hero.lastName == null) hero.lastName = parts.slice(1).join(' ') || '';
        modified = true;
      }
      if (hero.aboutDesc == null) {
        hero.aboutDesc =
          'I’m a software developer focused on building secure, responsive, and production-ready digital products—bringing together clean interfaces, scalable APIs, and thoughtful engineering decisions.';
        modified = true;
      }
      if (modified) {
        await hero.save();
      }
    }
    const publicProfile = hero.toObject();
    publicProfile.contactFormEnabled = Boolean(resolveContactRecipient(publicProfile));
    delete publicProfile.contactRecipientEmail;
    res.status(200).json({ success: true, data: publicProfile });
  } catch (error) {
    console.error('[Hero Controller Error - getHero]', error);
    res.status(500).json({
      success: false,
      message: 'Server error retrieving hero section data',
    });
  }
};

// @desc    Update hero section data
// @route   PUT /api/hero
// @access  Private/Admin
export const updateHero = async (req, res) => {
  try {
    let contactLinks;
    let contactRecipientEmail;
    if (req.body.contactRecipientEmail !== undefined) {
      try { contactRecipientEmail = validateRecipientEmail(req.body.contactRecipientEmail); }
      catch (error) { return res.status(400).json({ success: false, message: error.message }); }
    }
    if (req.body.contactLinks !== undefined) {
      try { contactLinks = validateContactLinks(req.body.contactLinks); }
      catch (error) { return res.status(400).json({ success: false, message: error.message }); }
    }
    const {
      firstName,
      lastName,
      name,
      title,
      titles,
      shortDesc,
      projectsCompleted,
      experienceYears,
      highlightText,
      resumeUrl,
    } = req.body;

    let parsedTitles;
    if (Array.isArray(titles)) {
      parsedTitles = titles.map((t) => String(t).trim()).filter(Boolean);
    } else if (typeof titles === 'string') {
      parsedTitles = titles
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
    }

    const primaryTitle =
      parsedTitles && parsedTitles.length > 0
        ? parsedTitles[0]
        : title !== undefined
        ? title.trim()
        : undefined;

    let computedName = name !== undefined ? name.trim() : undefined;
    if (firstName !== undefined || lastName !== undefined) {
      const f = firstName !== undefined ? firstName.trim() : '';
      const l = lastName !== undefined ? lastName.trim() : '';
      computedName = `${f} ${l}`.trim();
    }

    const updatePayload = {
      ...(contactRecipientEmail !== undefined && { contactRecipientEmail }),
      ...(contactLinks !== undefined && { contactLinks }),
      ...(firstName !== undefined && { firstName: firstName.trim() }),
      ...(lastName !== undefined && { lastName: lastName.trim() }),
      ...(computedName !== undefined && { name: computedName }),
      ...(primaryTitle !== undefined && { title: primaryTitle }),
      ...(parsedTitles !== undefined && { titles: parsedTitles }),
      ...(shortDesc !== undefined && { shortDesc: shortDesc.trim() }),
      ...(projectsCompleted !== undefined && { projectsCompleted: projectsCompleted.trim() }),
      ...(experienceYears !== undefined && { experienceYears: experienceYears.trim() }),
      ...(highlightText !== undefined && { highlightText: highlightText.trim() }),
      ...(resumeUrl !== undefined && { resumeUrl: resumeUrl.trim() }),
      ...(req.body.aboutDesc !== undefined && { aboutDesc: req.body.aboutDesc.trim() }),
    };

    let hero = await Hero.findOne();
    if (!hero) {
      hero = await Hero.create(updatePayload);
    } else {
      hero = await Hero.findByIdAndUpdate(hero._id, updatePayload, {
        new: true,
        runValidators: true,
      });
    }

    res.status(200).json({
      success: true,
      message: 'Hero section updated successfully',
      data: hero,
    });
  } catch (error) {
    console.error('[Hero Controller Error - updateHero]', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating hero section data',
    });
  }
};
