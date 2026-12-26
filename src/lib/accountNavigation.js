export const isManagementRole = role => ['superadmin', 'admin', 'support', 'editor'].includes(role);

export const accountDestination = role => isManagementRole(role) ? '/admin' : '/account';

export const roleProfiles={
  visitor:{label:'Membre',description:'Consulte les contenus publiés et gère son propre profil.'},
  editor:{label:'Éditeur',description:'Gère les contenus du site et leur modération.'},
  support:{label:'Assistance',description:'Gère les messages, les demandes et le suivi des abonnés.'},
  admin:{label:'Administrateur',description:'Gère les contenus, les comptes et les réglages du site.'},
  superadmin:{label:'Superadministrateur',description:'Dispose de tous les droits, y compris la gestion des superadministrateurs.'}
};

export function canAccessAdminPath(role,path){
  if(!isManagementRole(role))return false;
  const area=path.split('/').filter(Boolean)[1] || '';
  const areas=['','pages','events','programs','communities','gallery','videos','testimonials','translations',
    'messages','comments','requests','newsletter','users','members','settings'];
  if(!areas.includes(area))return false;
  if(role==='admin' || role==='superadmin')return true;
  if(role==='support')return ['','messages','comments','requests','newsletter'].includes(area);
  return !['users','members','requests','newsletter'].includes(area);
}
