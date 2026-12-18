const mongoose=require('mongoose');
const {ESTADOS,PRIORIDADES,TIPOS}=require('./validaciones');
const esquema=new mongoose.Schema({
 titulo:{type:String,required:true,trim:true,maxlength:200},descripcion:{type:String,required:true,trim:true,maxlength:3000},
 tipo:{type:String,enum:TIPOS,default:'otra'},ubicacion:{type:String,required:true,trim:true,maxlength:200},
 prioridad:{type:String,enum:PRIORIDADES,default:'Media'},estado:{type:String,enum:ESTADOS,default:'Pendiente'},
 fecha_reporte:{type:Date,default:Date.now},reportado_por:{usuario_id:{type:String,required:true},nombre:{type:String,default:''}},
 tecnico_asignado:{usuario_id:String,nombre:String},tecnico_id:String,proveedor_id:String,orden_id:String,fecha_asignacion:Date,
 fotos_reporte:{type:[String],default:[]},foto_antes:String,foto_despues:String,fecha_solucion:Date,resumen_reparacion:String,
 historial_estados:[{estado:{type:String,enum:ESTADOS},fecha:{type:Date,default:Date.now},usuario_id:String,comentario:String,accion:String}]
},{timestamps:{createdAt:'creado_en',updatedAt:'actualizado_en'},versionKey:false});
esquema.index({estado:1,fecha_reporte:-1}); esquema.index({tipo:1,prioridad:1,ubicacion:1});
esquema.index({'reportado_por.usuario_id':1,fecha_reporte:-1}); esquema.index({tecnico_id:1,estado:1});
const Incidencia=mongoose.model('incidencias',esquema,'incidencias');
const plano=d=>d&&({
 incidencia_id:String(d._id),titulo:d.titulo,descripcion:d.descripcion,tipo:d.tipo,ubicacion:d.ubicacion,prioridad:d.prioridad,
 estado:d.estado,fecha_reporte:d.fecha_reporte,reportado_por:d.reportado_por,tecnico_asignado:d.tecnico_asignado||null,
 tecnico_id:d.tecnico_id||null,proveedor_id:d.proveedor_id||null,orden_id:d.orden_id||null,fecha_asignacion:d.fecha_asignacion||null,
 fotos_reporte:d.fotos_reporte||[],foto_antes:d.foto_antes||null,foto_despues:d.foto_despues||null,
 fecha_solucion:d.fecha_solucion||null,resumen_reparacion:d.resumen_reparacion||null,
 historial_estados:d.historial_estados||[],creado_en:d.creado_en,actualizado_en:d.actualizado_en
});
const repo={
 lista:()=>mongoose.connection.readyState===1,
 ping:()=>mongoose.connection.db.command({ping:1}),
 obtener:async id=>plano(await Incidencia.findById(id).lean()),
 async listar(f,solucionadas=false){
  const filtro={};
  if(f.estado) filtro.estado=f.estado; if(solucionadas) filtro.estado='Solucionado';
  if(f.tipo) filtro.tipo=f.tipo; if(f.prioridad) filtro.prioridad=f.prioridad;
  if(f.ubicacion) filtro.ubicacion=new RegExp(f.ubicacion.replace(/[.*+?^\${}()|[\]\\]/g,'\\$&'),'i');
  if(f.reportado_por) filtro['reportado_por.usuario_id']=f.reportado_por;
  if(f.tecnico_id||f.responsable_id) filtro.tecnico_id=f.tecnico_id||f.responsable_id;
  if(f.fecha_desde||f.fecha_hasta) filtro.fecha_solucion={};
  if(f.fecha_desde) filtro.fecha_solucion.$gte=new Date(f.fecha_desde+'T00:00:00.000Z');
  if(f.fecha_hasta) filtro.fecha_solucion.$lte=new Date(f.fecha_hasta+'T23:59:59.999Z');
  const pagina=f.pagina||1,limite=f.limite||20;
  const [docs,total]=await Promise.all([Incidencia.find(filtro).sort({fecha_reporte:-1,_id:-1}).skip((pagina-1)*limite).limit(limite).lean(),Incidencia.countDocuments(filtro)]);
  return {datos:docs.map(plano),total};
 },
 contar:()=>Incidencia.countDocuments(),
 async insertarIniciales(datos){return Incidencia.insertMany(datos);},
 async crear(datos){const d=await Incidencia.create(datos);return plano(d.toObject());},
 async actualizar(id,cambios){return plano(await Incidencia.findByIdAndUpdate(id,cambios,{new:true,runValidators:true}).lean());},
 async estadisticas(f){
  const match={}; if(f.fecha_desde||f.fecha_hasta) match.fecha_reporte={};
  if(f.fecha_desde) match.fecha_reporte.$gte=new Date(f.fecha_desde+'T00:00:00.000Z');
  if(f.fecha_hasta) match.fecha_reporte.$lte=new Date(f.fecha_hasta+'T23:59:59.999Z');
  const grupos=await Incidencia.aggregate([{$match:match},{$group:{_id:'$'+f.agrupar_por,cantidad:{$sum:1}}},{$sort:{_id:1}}]);
  return {grupos:grupos.map(g=>({categoria:g._id||'Sin dato',cantidad:g.cantidad})),total_incidencias:grupos.reduce((s,g)=>s+g.cantidad,0)};
 },
 async zonas(f){
  const match={ubicacion:{$in:f.ubicaciones}}; if(f.tipo)match.tipo=f.tipo;
  if(f.fecha_desde||f.fecha_hasta)match.fecha_reporte={};
  if(f.fecha_desde)match.fecha_reporte.$gte=new Date(f.fecha_desde+'T00:00:00.000Z');
  if(f.fecha_hasta)match.fecha_reporte.$lte=new Date(f.fecha_hasta+'T23:59:59.999Z');
  const grupos=await Incidencia.aggregate([{$match:match},{$group:{_id:'$ubicacion',cantidad:{$sum:1}}}]);
  const total=grupos.reduce((s,g)=>s+g.cantidad,0);
  return f.ubicaciones.map(ubicacion=>{const cantidad=grupos.find(g=>g._id===ubicacion)?.cantidad||0;return {ubicacion,cantidad_incidencias:cantidad,porcentaje_del_total:total?Math.round(cantidad*10000/total)/100:0};});
 }
};
module.exports=repo;
