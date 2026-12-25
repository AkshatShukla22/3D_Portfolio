import Project from '../models/Project.js';
import cloudinary from '../config/cloudinary.js';
import { optimizeImage } from '../utils/imageOptimizer.js';

// Default curated projects for Akshat Shukla's portfolio
const DEFAULT_PROJECTS = [
  {
    title: 'DriveDeal',
    slug: 'drivedeal',
    category: 'Full Stack Platform',
    shortDescription:
      'High-performance automotive marketplace and inventory system engineered with real-time listings, multi-filter search aggregation, and secure booking pipelines.',
    longDescription:
      'DriveDeal is a comprehensive, full-stack automotive commerce ecosystem built to streamline vehicle sales, dealer inventory management, and buyer discovery. Engineered with a scalable microservices-inspired architecture, it features real-time vehicle status telemetry, high-throughput search queries with MongoDB aggregations, and Cloudinary media optimization pipelines for ultra-fast showroom page loads. Designed to replace legacy classified portals with a modern, reactive interface.',
    description:
      'High-performance automotive marketplace and inventory system engineered with real-time listings, multi-filter search aggregation, and secure booking pipelines.',
    points: [
      'Engineered multi-dimensional aggregation pipelines in MongoDB for instant sub-50ms vehicle filtering across make, price, mileage, and drivetrain.',
      'Architected secure role-based access control (RBAC) separating dealer management portals, customer accounts, and administrative oversight.',
      'Integrated Cloudinary media pipelines with automated WebP conversion and responsive srcset delivering 60% faster asset loading.',
      'Implemented secure transaction reservations and test-drive scheduling workflows with automated confirmation notifications.',
      'Built modular, reusable component hierarchy in React with responsive touch-friendly vehicle inspection carousels.',
    ],
    technologies: ['React', 'Node.js', 'Express', 'MongoDB', 'Cloudinary', 'JWT', 'REST API'],
    liveUrl: 'https://drivedeal.vercel.app',
    githubUrl: 'https://github.com/akshatshukla',
    isFeatured: true,
    order: 1,
  },
  {
    title: 'AITopedia',
    slug: 'aitopedia',
    category: 'AI Knowledge Hub',
    shortDescription:
      'Curated intelligence directory aggregating cutting-edge AI utilities with algorithmic categorization, dynamic search indexing, and content curation.',
    longDescription:
      'AITopedia is a centralized knowledge and discovery hub designed to catalog, evaluate, and benchmark state-of-the-art artificial intelligence models, tools, and developer APIs. Featuring an intelligent tagging matrix and automated metadata extraction, it enables engineers and tech leads to quickly discover the optimal AI tooling for their workflows.',
    description:
      'Curated intelligence directory aggregating cutting-edge AI utilities with algorithmic categorization, dynamic search indexing, and content curation.',
    points: [
      'Designed an algorithmic categorization engine grouping 500+ AI tools across NLP, Computer Vision, Audio Generation, and Autonomous Agents.',
      'Implemented dynamic search indexing and debounce query optimization ensuring instant real-time results without server overload.',
      'Built automated user bookmarking, collections, and rating infrastructure backed by secure JWT authentication.',
      'Engineered responsive dark-mode first design adhering to modern editorial web typography and accessible keyboard navigation.',
      'Optimized server response caching reducing duplicate query overhead by 40% across public directory pages.',
    ],
    technologies: ['MERN Stack', 'RESTful API', 'JWT', 'Responsive Design', 'Node.js', 'MongoDB'],
    liveUrl: 'https://aitopedia.vercel.app',
    githubUrl: 'https://github.com/akshatshukla',
    isFeatured: true,
    order: 2,
  },
  {
    title: 'Respawn Hub',
    slug: 'respawn-hub',
    category: 'Esports & Community Portal',
    shortDescription:
      'Community and tournament coordination platform crafted for competitive gaming collectives, featuring roster management and live match brackets.',
    longDescription:
      'Respawn Hub provides an end-to-end management suite for esports organizations, tournament organizers, and gaming clans. The platform automates double-elimination brackets, roster check-ins, live score recording, and player statistics tracking across multiplayer titles.',
    description:
      'Community and tournament coordination platform crafted for competitive gaming collectives, featuring roster management and live match brackets.',
    points: [
      'Architected dynamic tournament bracket generator supporting single and double-elimination seedings with automatic progression.',
      'Developed real-time team roster management with player role designations, substitution handling, and captain verification.',
      'Integrated live match score reporting pipelines with dispute resolution auditing for community tournament administrators.',
      'Designed high-contrast gaming-editorial UI featuring cinematic crimson glows, responsive layout grids, and low-latency interaction states.',
      'Implemented RESTful endpoints with comprehensive request sanitization and rate limiting against automated spam.',
    ],
    technologies: ['React', 'Node.js', 'Express', 'MongoDB', 'CSS Modules', 'REST API'],
    liveUrl: 'https://respawnhub.vercel.app',
    githubUrl: 'https://github.com/akshatshukla',
    isFeatured: true,
    order: 3,
  },
  {
    title: 'Medicare',
    slug: 'medicare',
    category: 'Healthcare Management',
    shortDescription:
      'Patient consultation scheduling and electronic health records management platform built with granular access control and strict data privacy protocols.',
    longDescription:
      'Medicare is an enterprise-grade digital health records and appointment booking platform engineered to simplify clinical communication between patients, physicians, and clinic staff. Built with strict data privacy principles, role-segregated dashboards, and auditable medical record timelines.',
    description:
      'Patient consultation scheduling and electronic health records management platform built with granular access control and strict data privacy protocols.',
    points: [
      'Implemented fine-grained role-segregated portals allowing doctors, patients, and receptionists dedicated access privileges.',
      'Engineered conflict-free consultation scheduling engine preventing double-booking and managing doctor availability slots.',
      'Architected digital prescription and medical record ledger with encrypted document storage and immutable audit logs.',
      'Utilized Sharp image processing on the backend to compress laboratory reports and diagnostic scans before secure storage.',
      'Crafted accessible, high-legibility interface components adhering to WCAG 2.1 AA accessibility guidelines for patient-facing views.',
    ],
    technologies: ['MERN Stack', 'Role-Based Auth', 'REST API', 'Sharp', 'Express', 'MongoDB'],
    liveUrl: 'https://medicare-portal.vercel.app',
    githubUrl: 'https://github.com/akshatshukla',
    isFeatured: true,
    order: 4,
  },
];

// Helper: Seed default projects and upgrade existing records if missing points/longDescription
const listProjects = () => Project.find().sort({ order: 1, createdAt: -1 });
let projectSeed;

async function listCuratedProjects() {
  const projects = await listProjects();
  if (!projects.length) {
    projectSeed ??= Project.insertMany(DEFAULT_PROJECTS).finally(() => { projectSeed = undefined; });
    await projectSeed;
    return listProjects();
  }

  const defaults = new Map(DEFAULT_PROJECTS.map(project => [project.slug, project]));
  const updates = [];
  for (const project of projects) {
    const fallback = defaults.get(project.slug);
    if (fallback && (!project.points?.length || !project.longDescription)) {
      updates.push({
        updateOne: {
          filter: { _id: project._id, updatedAt: project.updatedAt },
          update: { $set: {
            shortDescription: project.shortDescription || fallback.shortDescription,
            longDescription: project.longDescription || fallback.longDescription,
            points: project.points?.length ? project.points : fallback.points,
          } },
        },
      });
    }
  }
  if (updates.length) {
    await Project.bulkWrite(updates);
    return listProjects();
  }
  return projects;
}

// Helper: Parse array input from either JSON string or comma/newline separated text
const parseArrayField = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.map((v) => String(v).trim()).filter(Boolean);
    } catch {
      // Split on newlines if multiple lines, else on commas
      const delimiter = value.includes('\n') ? '\n' : ',';
      return value.split(delimiter).map((v) => v.trim()).filter(Boolean);
    }
  }
  return [];
};

// Uploading must be atomic from the admin's perspective.  Previously a failed
// Cloudinary upload was only logged, while the project update still returned
// success, which made selected images silently disappear.
const uploadProjectImage = async (file) => {
  const optimizedBuffer = await optimizeImage(file.buffer, { width: 1400 });
  const uploadResult = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: 'portfolio/projects', format: 'webp' },
      (err, result) => (err ? reject(err) : resolve(result))
    );
    stream.end(optimizedBuffer);
  });

  if (!uploadResult?.secure_url || !uploadResult?.public_id) {
    throw new Error('Cloudinary did not return a valid image URL.');
  }

  return {
    url: uploadResult.secure_url,
    cloudinaryId: uploadResult.public_id,
    caption: file.originalname || '',
  };
};

const uploadProjectImages = async (files, startingOrder) => {
  const uploadedImages = [];
  // Process uploads in batches of 4 to prevent memory saturation and Cloudinary rate/socket errors
  const BATCH_SIZE = 4;
  for (let i = 0; i < files.length; i += BATCH_SIZE) {
    const chunk = files.slice(i, i + BATCH_SIZE);
    const chunkResults = await Promise.all(chunk.map((file) => uploadProjectImage(file)));
    uploadedImages.push(...chunkResults);
  }

  return uploadedImages.map((image, index) => ({
    ...image,
    order: startingOrder + index,
  }));
};

// @desc Upload a single project image before saving the project metadata
// @route POST /api/projects/images
// @access Private/Admin
export const uploadProjectImageAsset = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please select an image to upload.' });
    }
    const image = await uploadProjectImage(req.file);
    res.status(201).json({ success: true, data: image });
  } catch (error) {
    next(error);
  }
};

// Remove staged uploads when the final project save fails. Never remove an
// image already referenced by a project.
export const cleanupProjectImageAssets = async (req, res, next) => {
  try {
    const ids = req.body?.cloudinaryIds;
    if (!Array.isArray(ids) || ids.length > 30 || ids.some((id) =>
      typeof id !== 'string' || !/^portfolio\/projects\/[a-zA-Z0-9_-]+$/.test(id)
    )) {
      return res.status(400).json({ success: false, message: 'Invalid project image IDs.' });
    }

    let deleted = 0;
    for (const id of new Set(ids)) {
      const inUse = await Project.exists({
        $or: [{ 'images.cloudinaryId': id }, { cloudinaryId: id }],
      });
      if (!inUse) {
        await cloudinary.uploader.destroy(id);
        deleted += 1;
      }
    }
    res.json({ success: true, deleted });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all projects
// @route   GET /api/projects
// @access  Public
export const getProjects = async (req, res, next) => {
  try {
    const projects = await listCuratedProjects();
    res.json({
      success: true,
      count: projects.length,
      data: projects,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single project by ID or slug
// @route   GET /api/projects/:idOrSlug
// @access  Public
export const getProject = async (req, res, next) => {
  try {
    const { idOrSlug } = req.params;
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(idOrSlug);

    const project = isObjectId
      ? await Project.findById(idOrSlug)
      : await Project.findOne({ slug: idOrSlug.toLowerCase().trim() });

    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    res.json({
      success: true,
      data: project,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reorder projects sequence via drag & drop
// @route   PUT /api/projects/reorder
// @access  Private/Admin
export const reorderProjects = async (req, res, next) => {
  try {
    const { orderedIds } = req.body;
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide an array of project IDs in order',
      });
    }

    const bulkOps = orderedIds.map((id, index) => ({
      updateOne: {
        filter: { _id: id },
        update: { $set: { order: index + 1 } },
      },
    }));

    await Project.bulkWrite(bulkOps);
    const updated = await Project.find().sort({ order: 1, createdAt: -1 });

    res.status(200).json({
      success: true,
      message: 'Projects sequence reordered successfully',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new project
// @route   POST /api/projects
// @access  Private/Admin
export const createProject = async (req, res, next) => {
  try {
    const {
      title,
      slug,
      category,
      shortDescription,
      longDescription,
      description,
      technologies,
      points,
      liveUrl,
      appUrl,
      githubUrl,
      isFeatured,
      order,
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Project title is required' });
    }

    if (!category || !category.trim()) {
      return res.status(400).json({ success: false, message: 'Project category is required' });
    }

    // Parse existing images sent as JSON array if any
    let parsedImages = [];
    if (req.body.existingImages) {
      try {
        const parsed = typeof req.body.existingImages === 'string'
          ? JSON.parse(req.body.existingImages)
          : req.body.existingImages;
        if (Array.isArray(parsed)) {
          parsedImages = parsed;
        }
      } catch (err) {
        console.warn('[Project Controller] Failed to parse existingImages:', err.message);
      }
    }

    // Process newly uploaded files (multiple images support)
    const filesToUpload = req.files || (req.file ? [req.file] : []);
    const requestedImageCount = Number(req.body.newImageCount || 0);
    if (requestedImageCount > filesToUpload.length) {
      return res.status(400).json({
        success: false,
        message: `Image upload was incomplete: ${requestedImageCount} image(s) selected but ${filesToUpload.length} received. Please select the images again and retry.`,
      });
    }
    if (filesToUpload.length > 0) {
      const uploadedImages = await uploadProjectImages(filesToUpload, parsedImages.length + 1);
      parsedImages.push(...uploadedImages);
    }

    // If explicit imageUrl was provided and no images array, include it
    if (req.body.imageUrl && parsedImages.length === 0) {
      parsedImages.push({
        url: req.body.imageUrl.trim(),
        cloudinaryId: '',
        caption: title,
        order: 1,
      });
    }

    const primaryImageUrl = parsedImages[0]?.url || req.body.imageUrl || '';
    const primaryCloudinaryId = parsedImages[0]?.cloudinaryId || '';

    const resolvedShortDesc = (shortDescription || description || '').trim();
    const resolvedLongDesc = (longDescription || description || shortDescription || '').trim();

    const project = await Project.create({
      title: title.trim(),
      slug: (slug || title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, ''),
      category: category.trim(),
      shortDescription: resolvedShortDesc,
      longDescription: resolvedLongDesc,
      description: resolvedShortDesc,
      points: parseArrayField(points),
      technologies: parseArrayField(technologies),
      images: parsedImages,
      imageUrl: primaryImageUrl,
      cloudinaryId: primaryCloudinaryId,
      liveUrl: (liveUrl || '').trim(),
      appUrl: (appUrl || '').trim(),
      githubUrl: (githubUrl || '').trim(),
      isFeatured: isFeatured !== undefined ? String(isFeatured) === 'true' : true,
      order: order ? Number(order) : 0,
    });

    res.status(201).json({
      success: true,
      message: 'Project created and published successfully',
      data: project,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update project
// @route   PUT /api/projects/:id
// @access  Private/Admin
export const updateProject = async (req, res, next) => {
  try {
    let project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    // Parse existing images sent as JSON array
    let currentImages = [];
    if (req.body.existingImages !== undefined) {
      try {
        const parsed = typeof req.body.existingImages === 'string'
          ? JSON.parse(req.body.existingImages)
          : req.body.existingImages;
        if (Array.isArray(parsed)) {
          currentImages = parsed;
        }
      } catch (err) {
        console.warn('[Project Controller] Failed to parse existingImages:', err.message);
        currentImages = project.images || [];
      }
    } else {
      currentImages = project.images || [];
    }

    // Keep a record of removed assets, but only delete them after the database
    // update and any new uploads complete successfully.
    const previousImages = Array.isArray(project.images) ? [...project.images] : [];

    // Process newly uploaded files
    const filesToUpload = req.files || (req.file ? [req.file] : []);
    const requestedImageCount = Number(req.body.newImageCount || 0);
    if (requestedImageCount > filesToUpload.length) {
      return res.status(400).json({
        success: false,
        message: `Image upload was incomplete: ${requestedImageCount} image(s) selected but ${filesToUpload.length} received. Please select the images again and retry.`,
      });
    }
    if (filesToUpload.length > 0) {
      const uploadedImages = await uploadProjectImages(filesToUpload, currentImages.length + 1);
      currentImages.push(...uploadedImages);
    }

    // Update fields
    if (req.body.title) project.title = req.body.title.trim();
    if (req.body.slug) project.slug = req.body.slug.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
    if (req.body.category) project.category = req.body.category.trim();
    if (req.body.shortDescription !== undefined) project.shortDescription = req.body.shortDescription.trim();
    if (req.body.longDescription !== undefined) project.longDescription = req.body.longDescription.trim();
    if (req.body.description !== undefined) project.description = req.body.description.trim();
    if (req.body.liveUrl !== undefined) project.liveUrl = req.body.liveUrl.trim();
    if (req.body.appUrl !== undefined) project.appUrl = req.body.appUrl.trim();
    if (req.body.githubUrl !== undefined) project.githubUrl = req.body.githubUrl.trim();
    if (req.body.isFeatured !== undefined) project.isFeatured = String(req.body.isFeatured) === 'true';
    if (req.body.order !== undefined) project.order = Number(req.body.order);

    if (req.body.points !== undefined) {
      project.points = parseArrayField(req.body.points);
    }
    if (req.body.technologies !== undefined) {
      project.technologies = parseArrayField(req.body.technologies);
    }

    project.images = currentImages;
    if (currentImages.length > 0) {
      project.imageUrl = currentImages[0].url;
      project.cloudinaryId = currentImages[0].cloudinaryId || '';
    } else if (req.body.imageUrl !== undefined) {
      project.imageUrl = req.body.imageUrl.trim();
    }

    // Fallbacks
    if (!project.shortDescription && project.description) {
      project.shortDescription = project.description;
    }
    if (!project.longDescription && project.shortDescription) {
      project.longDescription = project.shortDescription;
    }

    const updatedProject = await project.save();

    // Now that the update is safely persisted, remove images that the admin
    // explicitly took out of the gallery. Cleanup failure must not undo a
    // successful project update.
    if (req.body.existingImages !== undefined) {
      const retainedCloudinaryIds = new Set(currentImages.map((img) => img.cloudinaryId).filter(Boolean));
      for (const oldImg of previousImages) {
        if (oldImg.cloudinaryId && !retainedCloudinaryIds.has(oldImg.cloudinaryId)) {
          try {
            await cloudinary.uploader.destroy(oldImg.cloudinaryId);
          } catch (err) {
            console.warn('[Cloudinary Cleanup Warning]', err.message);
          }
        }
      }
    }

    res.json({
      success: true,
      message: 'Project updated successfully',
      data: updatedProject,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete project
// @route   DELETE /api/projects/:id
// @access  Private/Admin
export const deleteProject = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    // Cleanup all Cloudinary assets associated with project images
    if (Array.isArray(project.images)) {
      for (const img of project.images) {
        if (img.cloudinaryId) {
          try {
            await cloudinary.uploader.destroy(img.cloudinaryId);
          } catch (cErr) {
            console.warn('[Cloudinary Cleanup Warning]', cErr.message);
          }
        }
      }
    }

    if (project.cloudinaryId) {
      try {
        await cloudinary.uploader.destroy(project.cloudinaryId);
      } catch (cErr) {
        console.warn('[Cloudinary Cleanup Warning]', cErr.message);
      }
    }

    await project.deleteOne();

    res.json({
      success: true,
      message: 'Project deleted successfully',
      data: { id: req.params.id },
    });
  } catch (error) {
    next(error);
  }
};

