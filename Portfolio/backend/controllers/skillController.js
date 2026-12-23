import Skill from '../models/Skill.js';
import cloudinary from '../config/cloudinary.js';
import { optimizeSquareIcon } from '../utils/imageOptimizer.js';

// Initial default skills data aligned with Akshat's resume
const DEFAULT_SKILLS = [
  // Programming Languages
  {
    name: 'Python',
    category: 'Programming Languages',
    iconUrl: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/python/python-original.svg',
    order: 1,
  },
  {
    name: 'TypeScript',
    category: 'Programming Languages',
    iconUrl: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/typescript/typescript-original.svg',
    order: 2,
  },
  {
    name: 'JavaScript',
    category: 'Programming Languages',
    iconUrl: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/javascript/javascript-original.svg',
    order: 3,
  },
  {
    name: 'SQL',
    category: 'Programming Languages',
    iconUrl: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/azuresqldatabase/azuresqldatabase-original.svg',
    order: 4,
  },
  {
    name: 'C/C++',
    category: 'Programming Languages',
    iconUrl: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/cplusplus/cplusplus-original.svg',
    order: 5,
  },
  {
    name: 'C#',
    category: 'Programming Languages',
    iconUrl: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/csharp/csharp-original.svg',
    order: 6,
  },

  // Web & Frontend
  {
    name: 'React',
    category: 'Web & Frontend',
    iconUrl: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/react/react-original.svg',
    order: 1,
  },
  {
    name: 'Redux',
    category: 'Web & Frontend',
    iconUrl: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/redux/redux-original.svg',
    order: 2,
  },
  {
    name: 'Tailwind CSS',
    category: 'Web & Frontend',
    iconUrl: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/tailwindcss/tailwindcss-original.svg',
    order: 3,
  },
  {
    name: 'Vite',
    category: 'Web & Frontend',
    iconUrl: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/vitejs/vitejs-original.svg',
    order: 4,
  },
  {
    name: 'HTML5',
    category: 'Web & Frontend',
    iconUrl: 'https://res.cloudinary.com/dx2uhscno/image/upload/v1792145643/portfolio/skills/wqknqxqeasobmyln92vv.webp',
    iconCloudinaryId: 'portfolio/skills/wqknqxqeasobmyln92vv',
    order: 5,
  },
  {
    name: 'CSS3',
    category: 'Web & Frontend',
    iconUrl: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/css3/css3-original.svg',
    order: 6,
  },

  // Mobile Development
  {
    name: 'React Native',
    category: 'Mobile Development',
    iconUrl: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/reactnative/reactnative-original.svg',
    order: 1,
  },

  // Cloud & DevOps
  {
    name: 'Vercel',
    category: 'Cloud & DevOps',
    iconUrl: 'https://cdn.simpleicons.org/vercel/white',
    order: 1,
  },
  {
    name: 'Netlify',
    category: 'Cloud & DevOps',
    iconUrl: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/netlify/netlify-original.svg',
    order: 2,
  },

  // Databases & Storage
  {
    name: 'MongoDB',
    category: 'Databases & Storage',
    iconUrl: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/mongodb/mongodb-original.svg',
    order: 1,
  },
  {
    name: 'MySQL',
    category: 'Databases & Storage',
    iconUrl: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/mysql/mysql-original.svg',
    order: 2,
  },
  {
    name: 'Redis',
    category: 'Databases & Storage',
    iconUrl: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/redis/redis-original.svg',
    order: 3,
  },

  // Data Science & ML
  {
    name: 'Pandas',
    category: 'Data Science & ML',
    iconUrl: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/pandas/pandas-original.svg',
    order: 1,
  },
  {
    name: 'NumPy',
    category: 'Data Science & ML',
    iconUrl: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/numpy/numpy-original.svg',
    order: 2,
  },
  {
    name: 'Scikit-learn',
    category: 'Data Science & ML',
    iconUrl: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/scikitlearn/scikitlearn-original.svg',
    order: 3,
  },

  // Tools & Environment
  {
    name: 'Git',
    category: 'Tools & Environment',
    iconUrl: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/git/git-original.svg',
    order: 1,
  },
  {
    name: 'GitHub',
    category: 'Tools & Environment',
    iconUrl: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/github/github-original.svg',
    order: 2,
  },
  {
    name: 'Postman',
    category: 'Tools & Environment',
    iconUrl: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/postman/postman-original.svg',
    order: 3,
  },
  {
    name: 'Jupyter Notebook',
    category: 'Tools & Environment',
    iconUrl: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/jupyter/jupyter-original.svg',
    order: 4,
  },
];

// Helper: Seed default skills if collection is empty
const ensureDefaultSkills = async () => {
  const count = await Skill.countDocuments();
  if (count === 0) {
    console.log('[Skills Seeder] Seeding default portfolio tech stack...');
    await Skill.insertMany(DEFAULT_SKILLS);
  }
};

// @desc    Get all skills (grouped by category and sorted)
// @route   GET /api/skills
// @access  Public
export const getSkills = async (req, res) => {
  try {
    await ensureDefaultSkills();
    const skills = await Skill.find().sort({ categoryOrder: 1, order: 1, createdAt: 1 });

    // Extract unique categories preserving the categoryOrder sequence
    const categories = [...new Set(skills.map((s) => s.category))];

    // Extract skills featured in the About Section (up to 4, sorted by aboutOrder)
    const aboutSkills = skills
      .filter((s) => s.showInAbout)
      .sort((a, b) => (a.aboutOrder || 0) - (b.aboutOrder || 0));

    res.status(200).json({
      success: true,
      data: skills,
      categories,
      aboutSkills,
    });
  } catch (error) {
    console.error('[Skill Controller Error - getSkills]', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch tech stack skills',
    });
  }
};

// @desc    Create a new skill
// @route   POST /api/skills
// @access  Private/Admin
export const createSkill = async (req, res) => {
  try {
    const {
      name,
      category,
      order,
      iconUrl,
      categoryOrder,
      showInAbout,
      aboutSubtitle,
      aboutOrder,
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Skill name is required',
      });
    }

    if (!category || !category.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Skill section/category is required',
      });
    }

    const isShowInAbout = showInAbout === 'true' || showInAbout === true;
    if (isShowInAbout) {
      const currentAboutCount = await Skill.countDocuments({ showInAbout: true });
      if (currentAboutCount >= 4) {
        return res.status(400).json({
          success: false,
          message: 'Maximum 4 skills can be featured in the About section. Please uncheck another skill first.',
        });
      }
    }

    let finalAboutOrder = 0;
    if (isShowInAbout) {
      finalAboutOrder =
        aboutOrder !== undefined && Number(aboutOrder) > 0
          ? Number(aboutOrder)
          : (await Skill.countDocuments({ showInAbout: true })) + 1;
    }

    // Determine categoryOrder automatically if not explicitly provided
    let finalCategoryOrder = categoryOrder !== undefined && Number(categoryOrder) > 0 ? Number(categoryOrder) : 0;
    if (!finalCategoryOrder) {
      const existingInCat = await Skill.findOne({ category: category.trim() });
      if (existingInCat && existingInCat.categoryOrder) {
        finalCategoryOrder = existingInCat.categoryOrder;
      } else {
        const maxCatSkill = await Skill.findOne().sort({ categoryOrder: -1 });
        finalCategoryOrder = (maxCatSkill?.categoryOrder || 0) + 1;
      }
    }

    // Determine skill position inside category automatically if not provided
    let finalOrder = order !== undefined && Number(order) > 0 ? Number(order) : 0;
    if (!finalOrder) {
      const catCount = await Skill.countDocuments({ category: category.trim() });
      finalOrder = catCount + 1;
    }

    let finalIconUrl = (iconUrl && typeof iconUrl === 'string') ? iconUrl.trim() : '';
    let finalCloudinaryId = '';

    // If an icon file is uploaded, optimize and upload to Cloudinary
    if (req.file) {
      const optimizedBuffer = await optimizeSquareIcon(req.file.buffer, {
        size: 256,
        quality: 90,
      });

      const uploadResult = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder: 'portfolio/skills', format: 'webp' },
          (err, result) => {
            if (err) return reject(err);
            resolve(result);
          }
        );
        stream.end(optimizedBuffer);
      });

      finalIconUrl = uploadResult.secure_url;
      finalCloudinaryId = uploadResult.public_id;
    }

    const newSkill = await Skill.create({
      name: name.trim(),
      category: category.trim(),
      categoryOrder: finalCategoryOrder,
      order: finalOrder,
      iconUrl: finalIconUrl,
      iconCloudinaryId: finalCloudinaryId,
      showInAbout: isShowInAbout,
      aboutSubtitle: aboutSubtitle ? aboutSubtitle.trim().toUpperCase() : '',
      aboutOrder: finalAboutOrder,
    });

    res.status(201).json({
      success: true,
      message: `Skill "${newSkill.name}" added successfully to ${newSkill.category}!`,
      data: newSkill,
    });
  } catch (error) {
    console.error('[Skill Controller Error - createSkill]', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error creating skill',
    });
  }
};

// @desc    Update a skill
// @route   PUT /api/skills/:id
// @access  Private/Admin
export const updateSkill = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      category,
      order,
      iconUrl,
      removeIcon,
      showInAbout,
      aboutSubtitle,
      aboutOrder,
    } = req.body;

    const skill = await Skill.findById(id);
    if (!skill) {
      return res.status(404).json({
        success: false,
        message: 'Skill not found',
      });
    }

    if (name && name.trim()) {
      skill.name = name.trim();
    }
    if (category && category.trim()) {
      skill.category = category.trim();
    }
    if (order !== undefined) {
      skill.order = Number(order);
    }

    if (showInAbout !== undefined) {
      const isShowInAbout = showInAbout === 'true' || showInAbout === true;
      if (isShowInAbout && !skill.showInAbout) {
        const currentAboutCount = await Skill.countDocuments({ showInAbout: true, _id: { $ne: id } });
        if (currentAboutCount >= 4) {
          return res.status(400).json({
            success: false,
            message: 'Maximum 4 skills can be featured in the About section. Please uncheck another skill first.',
          });
        }
      }
      skill.showInAbout = isShowInAbout;
    }

    if (aboutSubtitle !== undefined) {
      skill.aboutSubtitle = aboutSubtitle.trim().toUpperCase();
    }

    if (aboutOrder !== undefined) {
      skill.aboutOrder = Number(aboutOrder);
    }

    // Check if new icon file uploaded
    if (req.file) {
      // Delete old from Cloudinary if exists
      if (skill.iconCloudinaryId) {
        try {
          await cloudinary.uploader.destroy(skill.iconCloudinaryId);
        } catch (cloudErr) {
          console.warn('[Cloudinary Cleanup Warning]', cloudErr.message);
        }
      }

      const optimizedBuffer = await optimizeSquareIcon(req.file.buffer, {
        size: 256,
        quality: 90,
      });

      const uploadResult = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder: 'portfolio/skills', format: 'webp' },
          (err, result) => {
            if (err) return reject(err);
            resolve(result);
          }
        );
        stream.end(optimizedBuffer);
      });

      skill.iconUrl = uploadResult.secure_url;
      skill.iconCloudinaryId = uploadResult.public_id;
    } else if (removeIcon === 'true' || removeIcon === true) {
      if (skill.iconCloudinaryId) {
        try {
          await cloudinary.uploader.destroy(skill.iconCloudinaryId);
        } catch (cloudErr) {
          console.warn('[Cloudinary Cleanup Warning]', cloudErr.message);
        }
      }
      skill.iconUrl = '';
      skill.iconCloudinaryId = '';
    } else if (iconUrl !== undefined) {
      skill.iconUrl = iconUrl.trim();
    }

    await skill.save();

    res.status(200).json({
      success: true,
      message: `Skill "${skill.name}" updated successfully!`,
      data: skill,
    });
  } catch (error) {
    console.error('[Skill Controller Error - updateSkill]', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error updating skill',
    });
  }
};

// @desc    Delete a skill
// @route   DELETE /api/skills/:id
// @access  Private/Admin
export const deleteSkill = async (req, res) => {
  try {
    const { id } = req.params;
    const skill = await Skill.findById(id);

    if (!skill) {
      return res.status(404).json({
        success: false,
        message: 'Skill not found',
      });
    }

    // Clean up Cloudinary asset if present
    if (skill.iconCloudinaryId) {
      try {
        await cloudinary.uploader.destroy(skill.iconCloudinaryId);
      } catch (cloudErr) {
        console.warn('[Cloudinary Cleanup Warning]', cloudErr.message);
      }
    }

    await Skill.findByIdAndDelete(id);

    res.status(200).json({
      success: true,
      message: `Skill "${skill.name}" removed successfully.`,
    });
  } catch (error) {
    console.error('[Skill Controller Error - deleteSkill]', error);
    res.status(500).json({
      success: false,
      message: 'Server error deleting skill',
    });
  }
};

// @desc    Reorder skills sequence within a category via drag & drop
// @route   PUT /api/skills/reorder-skills
// @access  Private/Admin
export const reorderSkills = async (req, res) => {
  try {
    const { orderedIds } = req.body;

    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide an array of skill IDs in sequence order',
      });
    }

    const bulkOps = orderedIds.map((id, index) => ({
      updateOne: {
        filter: { _id: id },
        update: { $set: { order: index + 1 } },
      },
    }));

    await Skill.bulkWrite(bulkOps);

    const updated = await Skill.find().sort({ categoryOrder: 1, order: 1, createdAt: 1 });
    const categories = [...new Set(updated.map((s) => s.category))];

    res.status(200).json({
      success: true,
      message: 'Skills sequence updated successfully',
      data: updated,
      categories,
    });
  } catch (error) {
    console.error('[Skill Controller Error - reorderSkills]', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reorder skills sequence',
    });
  }
};

// @desc    Reorder category sections sequence via drag & drop
// @route   PUT /api/skills/reorder-categories
// @access  Private/Admin
export const reorderCategories = async (req, res) => {
  try {
    const { orderedCategories } = req.body;

    if (!Array.isArray(orderedCategories) || orderedCategories.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide an array of category names in sequence order',
      });
    }

    const bulkOps = orderedCategories.map((category, index) => ({
      updateMany: {
        filter: { category },
        update: { $set: { categoryOrder: index + 1 } },
      },
    }));

    await Skill.bulkWrite(bulkOps);

    const updated = await Skill.find().sort({ categoryOrder: 1, order: 1, createdAt: 1 });
    const categories = [...new Set(updated.map((s) => s.category))];

    res.status(200).json({
      success: true,
      message: 'Tech Stack category sections reordered successfully',
      data: updated,
      categories,
    });
  } catch (error) {
    console.error('[Skill Controller Error - reorderCategories]', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reorder category sections',
    });
  }
};

