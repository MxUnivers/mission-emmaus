import { Router } from 'express';
import { Event } from '../models/Event.js';
import { Program } from '../models/Program.js';
import { Community } from '../models/Community.js';
import { Video } from '../models/Video.js';
import { GalleryFolder, GalleryImage } from '../models/Gallery.js';
import { Testimonial } from '../models/Testimonial.js';
import { ContactMessage } from '../models/ContactMessage.js';
import { User } from '../models/User.js';
import { CommunityRegistration } from '../models/CommunityRegistration.js';
import { ProgramAppointment } from '../models/ProgramAppointment.js';
import { auth, requireRole } from '../middleware/auth.js';
import { privateCache } from '../middleware/privateCache.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();

// GET /api/dashboard — stats globales pour le dashboard admin
router.get(
  '/',
  auth,
  requireRole('superadmin', 'admin', 'support', 'editor'),
  privateCache,
  asyncHandler(async (req, res) => {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const dayOfWeek = now.getDay() === 0 ? 6 : now.getDay() - 1;
    const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOfWeek);
    const startOfChart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);

    const [
      events, eventsThisMonth,
      messages, messagesUnread, messagesThisWeek,
      programs, communities, videos, galleryFolders,
      testimonialsActive, testimonialsInactive, users,
      communityRegistrationsPending, appointmentsPending,
      messagesRaw, eventsRaw, testimonialsRaw, messageStatuses,
      recentMessages, recentEvents,
    ] = await Promise.all([
      Event.countDocuments({ isDeleted: false }),
      Event.countDocuments({ isDeleted: false, date: { $gte: startOfMonth } }),
      ContactMessage.countDocuments(),
      ContactMessage.countDocuments({ status: 'new' }),
      ContactMessage.countDocuments({ createdAt: { $gte: startOfWeek } }),
      Program.countDocuments({ isDeleted: false }),
      Community.countDocuments({ isDeleted: false }),
      Video.countDocuments({ isDeleted: false }),
      GalleryFolder.countDocuments({ isDeleted: false }),
      Testimonial.countDocuments({ isDeleted: false, isActive: true }),
      Testimonial.countDocuments({ isDeleted: false, isActive: false }),
      User.countDocuments(),
      CommunityRegistration.countDocuments({ status: 'pending' }),
      ProgramAppointment.countDocuments({ status: 'pending' }),
      ContactMessage.find({ createdAt: { $gte: startOfChart } }).select('createdAt').lean(),
      Event.find({ date: { $gte: startOfChart } }).select('date').lean(),
      Testimonial.find({ createdAt: { $gte: startOfChart } }).select('createdAt').lean(),
      ContactMessage.find().select('status').lean(),
      ContactMessage.find().sort({ createdAt: -1 }).limit(5).select('name email subject status createdAt').lean(),
      Event.find({ isDeleted: false }).sort({ createdAt: -1 }).limit(5).select('title date location startTime createdAt').lean(),
    ]);

    res.json({
      stats: {
        events, eventsThisMonth, messages, messagesUnread, messagesThisWeek,
        programs, communities, videos, galleryFolders,
        testimonialsActive, testimonialsInactive, users, communityRegistrationsPending, appointmentsPending,
      },
      charts: { messagesRaw, eventsRaw, testimonialsRaw, messageStatuses },
      recent: { messages: recentMessages, events: recentEvents },
    });
  })
);

export default router;
