import { randomBytes } from 'node:crypto';
import { User } from '../models/User.js';
import { NewsletterSubscriber } from '../models/NewsletterSubscriber.js';
import { actionToken, actionUrl, enqueue } from './mail.js';
import { invitationMessages } from './newsletterMessages.js';

// Un compte invité ne peut se connecter avant d’avoir choisi son mot de passe.
export async function inviteSubscriber(subscriber){
  let user=await User.findOne({email:subscriber.email}),created=false;
  if(!user){
    try{
      user=await User.create({email:subscriber.email,name:subscriber.name || '',role:'visitor',
        password:randomBytes(32).toString('base64url'),invitationPending:true});
      created=true;
    }catch(error){
      if(error.code!==11000)throw error;
      user=await User.findOne({email:subscriber.email});
      if(!user)throw error;
    }
  }
  await NewsletterSubscriber.updateOne({_id:subscriber._id,status:'active'},{$set:{user:user._id}});
  const now=new Date(),cooldown=new Date(now.getTime()-5*60000);
  const claimed=await User.findOneAndUpdate({_id:user._id,isActive:true,invitationPending:true,
    $or:[{invitationRequestedAt:null},{invitationRequestedAt:{$lte:cooldown}}]},
    {$set:{invitationRequestedAt:now},$inc:{tokenVersion:1}},{returnDocument:'after'});
  if(!claimed)return {user:String(user._id),created,invitationPending:user.invitationPending,queued:false,active:user.isActive};
  const labels=invitationMessages(subscriber.language);
  try{
    const link=actionUrl('/activate-account',actionToken(claimed._id,'activate-account',claimed.tokenVersion),subscriber.language);
    await enqueue({key:'account-invite:'+claimed._id+':'+claimed.tokenVersion,to:claimed.email,
      subject:labels.subject,text:labels.body+' : '+link,kind:'invitation',user:claimed._id,tokenVersion:claimed.tokenVersion});
  }catch(error){
    await User.updateOne({_id:claimed._id,tokenVersion:claimed.tokenVersion},{$set:{invitationRequestedAt:null}});
    throw error;
  }
  return {user:String(claimed._id),created,invitationPending:true,queued:true,active:true};
}
