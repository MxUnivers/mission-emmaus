
import mongoose from 'mongoose';

const programAppointmentSchema = new mongoose.Schema(
  {
    program: { type: mongoose.Schema.Types.ObjectId, ref: 'Program', required: true, index: true },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    dialCode: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    email: { type: String, lowercase: true, trim: true, default: '' },
    requestedAt: { type: Date, required: true },
    note: { type: String, trim: true, default: '', maxlength: 1000 },
    status: { type: String, enum: ['pending', 'confirmed', 'rejected', 'completed'], default: 'pending', index: true },
    reviewedAt: { type: Date, default: null },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export const ProgramAppointment = mongoose.model('ProgramAppointment', programAppointmentSchema);
