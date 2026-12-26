import { SUPPORTED_LANGS } from '../models/helpers/i18n.js';

// Messages transactionnels envoyés dans la langue choisie lors de l’abonnement.
const messages={
  fr:{subject:'Confirmez votre abonnement à Emmaüs',confirm:'Confirmez votre abonnement',unsubscribe:'Se désabonner'},
  en:{subject:'Confirm your Emmaüs subscription',confirm:'Confirm your subscription',unsubscribe:'Unsubscribe'},
  de:{subject:'Bestätigen Sie Ihr Emmaüs-Abonnement',confirm:'Bestätigen Sie Ihr Abonnement',unsubscribe:'Abmelden'},
  zh:{subject:'确认您对以马忤斯的订阅',confirm:'请确认您的订阅',unsubscribe:'取消订阅'},
  es:{subject:'Confirme su suscripción a Emmaüs',confirm:'Confirme su suscripción',unsubscribe:'Cancelar la suscripción'},
  it:{subject:'Conferma la tua iscrizione a Emmaüs',confirm:'Conferma la tua iscrizione',unsubscribe:'Annulla l’iscrizione'},
  pt:{subject:'Confirme a sua inscrição na Emmaüs',confirm:'Confirme a sua inscrição',unsubscribe:'Cancelar a inscrição'}
};
export function newsletterMessages(lang){return messages[SUPPORTED_LANGS.includes(lang)?lang:'fr'];}
const invitations={
  fr:['Votre compte Emmaüs','Définissez votre mot de passe'],en:['Your Emmaüs account','Set your password'],
  de:['Ihr Emmaüs-Konto','Legen Sie Ihr Passwort fest'],zh:['您的以马忤斯账户','设置您的密码'],
  es:['Su cuenta de Emmaüs','Establezca su contraseña'],it:['Il tuo account Emmaüs','Imposta la tua password'],
  pt:['A sua conta Emmaüs','Defina a sua palavra-passe']
};
export function invitationMessages(lang){const [subject,body]=invitations[SUPPORTED_LANGS.includes(lang)?lang:'fr'];return {subject,body};}
