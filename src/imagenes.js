const fs=require('fs'),path=require('path'),crypto=require('crypto'),multer=require('multer');
const recibir=multer({storage:multer.memoryStorage(),limits:{fileSize:5*1024*1024,files:5},fileFilter(req,file,cb){if(!['image/jpeg','image/png','image/webp'].includes(file.mimetype))return cb(new Error('Solo JPEG, PNG o WEBP'));cb(null,true);}});
async function subirImagen(file){
 const {CLOUDINARY_CLOUD_NAME,CLOUDINARY_API_KEY,CLOUDINARY_API_SECRET}=process.env;
 if(CLOUDINARY_CLOUD_NAME&&CLOUDINARY_API_KEY&&CLOUDINARY_API_SECRET){
  const cloudinary=require('cloudinary').v2; cloudinary.config({cloud_name:CLOUDINARY_CLOUD_NAME,api_key:CLOUDINARY_API_KEY,api_secret:CLOUDINARY_API_SECRET,secure:true});
  return new Promise((resolve,reject)=>{const s=cloudinary.uploader.upload_stream({folder:process.env.CLOUDINARY_FOLDER||'incidencias',resource_type:'image'},(e,r)=>e?reject(e):resolve(r.secure_url));s.end(file.buffer);});
 }
 const dir=process.env.UPLOAD_DIR||path.join(__dirname,'..','uploads'); fs.mkdirSync(dir,{recursive:true});
 const ext={'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp'}[file.mimetype],name=crypto.randomUUID()+ext;
 fs.writeFileSync(path.join(dir,name),file.buffer,{flag:'wx'}); return '/archivos/'+name;
}
const guardar=(files=[])=>Promise.all(files.map(subirImagen));
module.exports={recibir,guardar};
