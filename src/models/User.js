import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, default: '' },
    firstName: { type: String, trim: true, default: '' },
    lastName: { type: String, trim: true, default: '' },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 6, select: false },
    role: { type: String, enum: ['superadmin', 'admin', 'support', 'editor', 'visitor'], default: 'visitor' },
    phone: { type: String, trim: true, default: '' },
    country: { type: String, trim: true, default: '' },
    dialCode: { type: String, trim: true, default: '' },
    notes: [{text:{type:String,required:true,maxlength:2000},author:{type:mongoose.Schema.Types.ObjectId,ref:'User'},createdAt:{type:Date,default:Date.now}}],
    notificationReadAt: { type: Date, default: null },
    tokenVersion: { type: Number, default: 0 },
    invitationPending: { type: Boolean, default: false },
    invitationRequestedAt: { type: Date, default: null },
    emailNotifications: { type: Boolean, default: true },
    notificationsEnabled: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

userSchema.pre('save', async function () {
  if (this.isModified('password')) this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.comparePassword = function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.methods.toSafeJSON = function () {
  const o = this.toObject();
  delete o.password;
  delete o.notes;
  delete o.invitationRequestedAt;
  return o;
};

export const User = mongoose.model('User', userSchema);
