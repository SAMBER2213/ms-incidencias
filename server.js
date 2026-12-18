const fs=require('fs'),path=require('path'),mongoose=require('mongoose');
const repo=require('./src/repositorio-mongo');
const {crearApp}=require('./src/app');
const {cargarSiVacia}=require('./src/server-seed');
const config=JSON.parse(fs.readFileSync(path.join(__dirname,'config.json'),'utf8'));
const PORT=process.env.PORT||config.puerto||3002;
const uri=process.env.MONGODB_URI||'mongodb://localhost:27017/'+(config.baseDeDatos||'incidencias_db');
const app=crearApp({repositorio:repo,claveInterna:process.env.CLAVE_INTERNA||'',nombre:config.nombre||'ms-incidencias'});
async function conectar(){
 for(let i=1;i<=30;i++){
  try{await mongoose.connect(uri,{serverSelectionTimeoutMS:3000});return;}
  catch(_){console.log('Esperando MongoDB ('+i+'/30)');await new Promise(r=>setTimeout(r,2000));}
 }
 throw new Error('No se pudo conectar a MongoDB');
}
conectar().then(async()=>{await cargarSiVacia(repo);app.listen(PORT,()=>console.log('ms-incidencias escuchando en el puerto '+PORT));})
 .catch(err=>{console.error(err.message);process.exit(1);});
