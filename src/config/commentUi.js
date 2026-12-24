// Libellés de secours, également importés par le seed des traductions.
export const commentUi={
  fr:{title:'Commentaires',write:'Ajouter un commentaire',empty:'Aucun commentaire publié.',pending:'Votre commentaire sera visible après modération.',mine:'Mes écrits',none:'Aucun écrit.',approved:'Approuvé',rejected:'Refusé',waiting:'En attente'},
  en:{title:'Comments',write:'Add a comment',empty:'No published comments.',pending:'Your comment will appear after moderation.',mine:'My writings',none:'No writings yet.',approved:'Approved',rejected:'Rejected',waiting:'Pending'},
  de:{title:'Kommentare',write:'Kommentar hinzufügen',empty:'Keine veröffentlichten Kommentare.',pending:'Ihr Kommentar erscheint nach der Prüfung.',mine:'Meine Beiträge',none:'Noch keine Beiträge.',approved:'Freigegeben',rejected:'Abgelehnt',waiting:'In Prüfung'},
  zh:{title:'评论',write:'添加评论',empty:'暂无已发布的评论。',pending:'您的评论将在审核后显示。',mine:'我的文章',none:'暂无内容。',approved:'已批准',rejected:'已拒绝',waiting:'待审核'},
  es:{title:'Comentarios',write:'Añadir un comentario',empty:'No hay comentarios publicados.',pending:'Tu comentario aparecerá después de la moderación.',mine:'Mis escritos',none:'Aún no hay escritos.',approved:'Aprobado',rejected:'Rechazado',waiting:'Pendiente'},
  it:{title:'Commenti',write:'Aggiungi un commento',empty:'Nessun commento pubblicato.',pending:'Il commento sarà visibile dopo la moderazione.',mine:'I miei scritti',none:'Nessuno scritto.',approved:'Approvato',rejected:'Rifiutato',waiting:'In attesa'},
  pt:{title:'Comentários',write:'Adicionar um comentário',empty:'Nenhum comentário publicado.',pending:'O seu comentário ficará visível após a moderação.',mine:'Os meus textos',none:'Ainda não há textos.',approved:'Aprovado',rejected:'Rejeitado',waiting:'Pendente'}
};
const edited={fr:'Modifié par la modération',en:'Edited by moderation',de:'Von der Moderation bearbeitet',
  zh:'经管理员修改',es:'Editado por moderación',it:'Modificato dalla moderazione',pt:'Editado pela moderação'};
for(const [lang,label] of Object.entries(edited))commentUi[lang].edited=label;
