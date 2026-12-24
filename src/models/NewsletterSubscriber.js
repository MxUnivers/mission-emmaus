
import mongoose from 'mongoose';
const schema=new mongoose.Schema({
  email:{type:String,required:true,lowercase:true,trim:true},
  name:{type:String,default:''}, community:{type:String,default:''},
  language:{type:String,enum:['fr','en','de','zh','es','it','pt'],default:'fr'},
  user:{type:mongoose.Schema.Types.ObjectId,ref:'User',default:null},
  notes:{type:[{text:{type:String,required:true,maxlength:2000},
    author:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},
    createdAt:{type:Date,default:Date.now}}],select:false,default:[]},
  status:{type:String,enum:['pending','active','unsubscribed'],default:'pending',index:true},
  consentAt:Date, confirmedAt:Date
},{timestamps:true});
schema.index({email:1},{unique:true});
export const NewsletterSubscriber=mongoose.model('NewsletterSubscriber',schema);





