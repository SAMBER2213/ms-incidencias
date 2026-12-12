const fs=require('fs');
const path=require('path');
async function cargarSiVacia(repositorio){
 const semilla=JSON.parse(fs.readFileSync(path.join(__dirname,'..','seed.json'),'utf8'));
 if(await repositorio.contar()===0&&semilla.length) await repositorio.insertarIniciales(semilla);
}
module.exports={cargarSiVacia};
