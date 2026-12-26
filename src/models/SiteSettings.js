import mongoose from 'mongoose';
import { optionalLocalizedString } from './helpers/i18n.js';

/**
 * Paramètres globaux du site (singleton : une seule ligne).
 * Tout est administrable : nom, logo, couleurs, contact, réseaux,
 * pasteur, vision/mission, footer.
 */
const siteSettingsSchema = new mongoose.Schema(
  {
    siteName: { type: String, default: 'Emmaüs' },
    tagline: optionalLocalizedString(),
    logo: { type: String, default: '' },
    newsletterImage: { type: String, default: '' },
    homeMediaOrder: {
      type: [String], default: () => ['gallery','videos','events'],
      validate: value => Array.isArray(value) && value.length===3 &&
        ['gallery','videos','events'].every(key=>value.includes(key))
    },
    logoAlt: { type: String, default: 'Logo Emmaüs' },
    colors: {
      primary: { type: String, default: '#D4A853' },
      primaryLight: { type: String, default: '#E8C989' },
      primaryDark: { type: String, default: '#B8923A' },
      secondary: { type: String, default: '#2D5F3F' },
      secondaryLight: { type: String, default: '#4A7F5F' },
      accent: { type: String, default: '#F5F0E8' },
      text: { type: String, default: '#2C3E50' },
      textLight: { type: String, default: '#5D6D7E' },
      background: { type: String, default: '#FFFFFF' },
      backgroundWarm: { type: String, default: '#FAF8F5' },
      footer: { type: String, default: '#1A1A2E' },
      footerText: { type: String, default: '#FFFFFF' },
    },
    phone: { type: String, default: '' },
    phones: [{ type: String, trim: true }],
    email: { type: String, default: '' },
    addresses: [{type:String,trim:true}],
    whatsappNumbers: [{type:String,trim:true}],
    whatsapp: { type: String, default: '' },
    address: { type: String, default: '' },
    social: {
      facebook: { type: String, default: '' },
      instagram: { type: String, default: '' },
      youtube: { type: String, default: '' },
      twitter: { type: String, default: '' },
      x: { type: String, default: '' },
      tiktok: { type: String, default: '' },
    },
    serviceTimes: {
      sunday: { type: String, default: '10:00 - 12:00' },
      wednesday: { type: String, default: '19:00 - 20:30' },
    },
    footerText: optionalLocalizedString(),
    copyright: { type: String, default: '' },
    slogan: optionalLocalizedString(),
    pastor: {
      name: { type: String, default: '' },
      title: optionalLocalizedString(),
      message: optionalLocalizedString(),
      photo: { type: String, default: '' },
    },
    vision: optionalLocalizedString(),
    mission: optionalLocalizedString(),
  },
  { timestamps: true }
);

export const SiteSettings = mongoose.model('SiteSettings', siteSettingsSchema);
