import Certificate from '../models/Certificate.js';
import cloudinary from '../config/cloudinary.js';
import { optimizeCertificateImage } from '../utils/imageOptimizer.js';

// @desc    Get all certificates
// @route   GET /api/certificates
// @access  Public
export const getCertificates = async (req, res) => {
  try {
    const certificates = await Certificate.find().sort({ order: 1, createdAt: -1 });

    res.status(200).json({
      success: true,
      count: certificates.length,
      data: certificates,
    });
  } catch (error) {
    console.error('[Certificate Controller Error - getCertificates]', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch certificates',
    });
  }
};

// @desc    Create a new certificate
// @route   POST /api/certificates
// @access  Private/Admin
export const createCertificate = async (req, res) => {
  try {
    const { title, issuedBy, category, year, credentialUrl, order } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Certificate title is required',
      });
    }

    if (!issuedBy || !issuedBy.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Issuing organization is required',
      });
    }

    if (!req.file && (!req.body.imageUrl || !req.body.imageUrl.trim())) {
      return res.status(400).json({
        success: false,
        message: 'Please provide or upload a certificate image',
      });
    }

    let finalImageUrl = req.body.imageUrl ? req.body.imageUrl.trim() : '';
    let finalCloudinaryId = '';

    // If file is provided, optimize and upload to Cloudinary
    if (req.file) {
      const optimizedBuffer = await optimizeCertificateImage(req.file.buffer, {
        width: 1400,
        quality: 85,
      });

      const uploadResult = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder: 'portfolio/certificates', format: 'webp' },
          (err, result) => {
            if (err) return reject(err);
            resolve(result);
          }
        );
        stream.end(optimizedBuffer);
      });

      finalImageUrl = uploadResult.secure_url;
      finalCloudinaryId = uploadResult.public_id;
    }

    const certificate = await Certificate.create({
      title: title.trim(),
      issuedBy: issuedBy.trim(),
      category: (category && category.trim()) || 'Credential',
      year: (year && year.trim()) || '',
      credentialUrl: (credentialUrl && credentialUrl.trim()) || '',
      imageUrl: finalImageUrl,
      imageCloudinaryId: finalCloudinaryId,
      order: Number(order) || 0,
    });

    res.status(201).json({
      success: true,
      message: 'Certificate created successfully',
      data: certificate,
    });
  } catch (error) {
    console.error('[Certificate Controller Error - createCertificate]', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create certificate',
    });
  }
};

// @desc    Update an existing certificate
// @route   PUT /api/certificates/:id
// @access  Private/Admin
export const updateCertificate = async (req, res) => {
  try {
    const certificate = await Certificate.findById(req.params.id);

    if (!certificate) {
      return res.status(404).json({
        success: false,
        message: 'Certificate not found',
      });
    }

    const { title, issuedBy, category, year, credentialUrl, order } = req.body;

    if (title !== undefined) certificate.title = title.trim();
    if (issuedBy !== undefined) certificate.issuedBy = issuedBy.trim();
    if (category !== undefined) certificate.category = category.trim();
    if (year !== undefined) certificate.year = year.trim();
    if (credentialUrl !== undefined) certificate.credentialUrl = credentialUrl.trim();
    if (order !== undefined) certificate.order = Number(order);

    // If new image file is provided
    if (req.file) {
      const optimizedBuffer = await optimizeCertificateImage(req.file.buffer, {
        width: 1400,
        quality: 85,
      });

      // Cleanup old Cloudinary asset
      if (certificate.imageCloudinaryId) {
        try {
          await cloudinary.uploader.destroy(certificate.imageCloudinaryId);
        } catch (cloudErr) {
          console.warn('[Cloudinary Cleanup Warning]', cloudErr.message);
        }
      }

      const uploadResult = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder: 'portfolio/certificates', format: 'webp' },
          (err, result) => {
            if (err) return reject(err);
            resolve(result);
          }
        );
        stream.end(optimizedBuffer);
      });

      certificate.imageUrl = uploadResult.secure_url;
      certificate.imageCloudinaryId = uploadResult.public_id;
    } else if (req.body.imageUrl && req.body.imageUrl.trim()) {
      certificate.imageUrl = req.body.imageUrl.trim();
    }

    await certificate.save();

    res.status(200).json({
      success: true,
      message: 'Certificate updated successfully',
      data: certificate,
    });
  } catch (error) {
    console.error('[Certificate Controller Error - updateCertificate]', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update certificate',
    });
  }
};

// @desc    Delete a certificate
// @route   DELETE /api/certificates/:id
// @access  Private/Admin
export const deleteCertificate = async (req, res) => {
  try {
    const certificate = await Certificate.findById(req.params.id);

    if (!certificate) {
      return res.status(404).json({
        success: false,
        message: 'Certificate not found',
      });
    }

    // Cleanup Cloudinary asset
    if (certificate.imageCloudinaryId) {
      try {
        await cloudinary.uploader.destroy(certificate.imageCloudinaryId);
      } catch (cloudErr) {
        console.warn('[Cloudinary Cleanup Warning]', cloudErr.message);
      }
    }

    await Certificate.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Certificate deleted successfully',
      data: { id: req.params.id },
    });
  } catch (error) {
    console.error('[Certificate Controller Error - deleteCertificate]', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete certificate',
    });
  }
};

// @desc    Reorder certificates sequence via drag & drop
// @route   PUT /api/certificates/reorder
// @access  Private/Admin
export const reorderCertificates = async (req, res) => {
  try {
    const { orderedIds } = req.body;

    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide an array of certificate IDs in order',
      });
    }

    const bulkOps = orderedIds.map((id, index) => ({
      updateOne: {
        filter: { _id: id },
        update: { $set: { order: index + 1 } },
      },
    }));

    await Certificate.bulkWrite(bulkOps);

    const updated = await Certificate.find().sort({ order: 1, createdAt: -1 });

    res.status(200).json({
      success: true,
      message: 'Certificates sequence reordered successfully',
      data: updated,
    });
  } catch (error) {
    console.error('[Certificate Controller Error - reorderCertificates]', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reorder certificates',
    });
  }
};

