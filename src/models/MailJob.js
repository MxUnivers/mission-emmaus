
import mongoose from 'mongoose';
const schema=new mongoose.Schema({
  key:{type:String,required:true,}, to:{type:String,required:true},
  subject:{type:String,required:true}, text:{type:String,required:true},
  kind:{type:String,default:'transactional'}, user:{type:mongoose.Schema.Types.ObjectId,ref:'User'}, subscriber:{type:mongoose.Schema.Types.ObjectId,ref:'NewsletterSubscriber'},
  tokenVersion:Number,
  status:{type:String,enum:['pending','sending','sent','cancelled'],default:'pending',index:true},
  attempts:{type:Number,default:0}, nextAt:{type:Date,default:Date.now,index:true},
  leaseUntil:Date, lastError:String
},{timestamps:true});
schema.index({key:1},{unique:true});
export const MailJob=mongoose.model('MailJob',schema);





