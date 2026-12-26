export const siteSettings = {
  // Informations de base
  siteName: "Emmaüs",
  homeMediaOrder: ['gallery','videos','events'],
  tagline: "Une église, une famille, une mission",
  
  // Logo
  logo: "https://res.cloudinary.com/dt6ammifo/image/upload/v1780270326/Gemini_Generated_Image_lp5ti0lp5ti0lp5t_a0guoi.png",
  logoAlt: "Logo Emmaüs",
  
  // Couleurs
  colors: {
    primary: "#D4A853",
    primaryLight: "#E8C989",
    primaryDark: "#B8923A",
    secondary: "#2D5F3F",
    secondaryLight: "#4A7F5F",
    accent: "#F5F0E8",
    text: "#2C3E50",
    textLight: "#5D6D7E",
    background: "#FFFFFF",
    backgroundWarm: "#FAF8F5",
    footer: "#1A1A2E",
    footerText: "#FFFFFF",
  },
  
  // Contact
  phone: "+225 05 65 14 03 59",
  phones: ["+225 05 65 14 03 59"],
  // L’adresse e-mail reste volontairement côté serveur et n’est pas rendue publique.
  whatsapp: "+225 05 65 14 03 59",
  address: "AIBS Business School, Cocody Danga, Abidjan, Côte d’Ivoire",
  
  // Réseaux sociaux
  social: {
    facebook: "",
    instagram: "",
    youtube: "",
    twitter: "",
    x: "",
    tiktok: "",
  },
  
  // Horaires du culte principal
  serviceTimes: {
    sunday: "10:00 - 12:00",
    wednesday: "19:00 - 20:30",
  },
  
  // Footer
  footer: {
    copyright: "Emmaüs. Tous droits réservés.",
    slogan: "Proclamer Christ, Édifier des disciples",
  },
  
  // Messages pastoraux
  pastor: {
    name: "Pasteur Jean Dupont",
    title: "Pasteur Principal",
    message: "Bienvenue à Emmaüs ! Notre désir est de vous accueillir dans une famille de foi où chacun peut découvrir l'amour de Dieu, grandir spirituellement et trouver sa place dans le corps de Christ.",
  },
  
  // Vision & Mission
  vision: "Devenir une église modèle de discipleship qui impacte notre communauté et le monde pour Christ.",
  mission: "Proclamer l'Évangile, édifier les croyants, servir la communauté et envoyer des missionnaires.",
};

export function contactValues(list,fallback){
  const values=Array.isArray(list)?list:[fallback];
  return [...new Set(values.map(v=>String(v ?? '').trim()).filter(Boolean))];
}
