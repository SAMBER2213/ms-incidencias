const express=require('express');
const path=require('path');
const multer=require('multer');
const {recibir,guardar}=require('./imagenes');
const {esId,esTexto,validarReporte,validarFiltros,validarFechas}=require('./validaciones');
const asincrona=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
const fallo=(res,status,error,campos)=>res.status(status).json(campos?{error,campos}:{error});

function crearApp({repositorio,claveInterna='',nombre='ms-incidencias'}){
 const app=express();
 app.use(express.json({limit:'1mb'}));
 const dir=process.env.UPLOAD_DIR||path.join(__dirname,'..','uploads');
 app.get('/ping',(req,res)=>res.json({servicio:nombre,estado:'ok'}));
 app.get('/health',asincrona(async(req,res)=>{try{await repositorio.ping();res.json({servicio:nombre,estado:'ok',baseDeDatos:'ok',fecha:new Date().toISOString()});}catch(_){res.status(503).json({servicio:nombre,estado:'error',baseDeDatos:'sin conexion'});}}));
 app.use((req,res,next)=>{if(!claveInterna||req.get('x-clave-interna')===claveInterna)return next();return fallo(res,401,'Clave interna inválida');});
 app.use('/archivos',express.static(dir));
 app.use((req,res,next)=>repositorio.lista()?next():fallo(res,503,'Base de datos no disponible todavía'));
 const validarId=(req,res,next)=>esId(req.params.incidencia_id)?next():fallo(res,400,'Identificador inválido');
 const actor=req=>req.get('x-usuario-id')||'';
 const tecnicoAsignado=(req,res,d)=>{if(!actor(req)||actor(req)!==d.tecnico_id){fallo(res,403,'Solo el técnico asignado puede realizar esta acción');return false;}return true;};

 app.get('/incidencias',asincrona(async(req,res)=>{const v=validarFiltros(req.query);if(v.campos)return fallo(res,400,'Filtros inválidos',v.campos);const r=await repositorio.listar(v.filtros);res.set('X-Total-Count',String(r.total)).json(r.datos);}));
 app.post('/incidencias',recibir.array('fotos',5),asincrona(async(req,res)=>{
  const v=validarReporte(req.body);if(v.campos)return fallo(res,400,'Datos inválidos o faltantes',v.campos);
  const uid=req.get('x-usuario-id');if(!esId(uid))return fallo(res,400,'Falta x-usuario-id con el ID del residente',['x-usuario-id']);
  const fotos=await guardar(req.files||[]),fecha=new Date();
  const creado=await repositorio.crear({...v.datos,estado:'Pendiente',fecha_reporte:fecha,reportado_por:{usuario_id:uid,nombre:req.get('x-usuario-nombre')||''},fotos_reporte:fotos,historial_estados:[{estado:'Pendiente',fecha,usuario_id:uid,accion:'Reporte creado'}]});
  res.status(201).json(creado);
 }));
 app.get('/incidencias/historial',asincrona(async(req,res)=>{
  const v=validarFiltros(req.query),fechas=validarFechas(req.query);
  if(v.campos||fechas.length)return fallo(res,400,'Filtros inválidos',[...(v.campos||[]),...fechas]);
  if(req.query.responsable_id!==undefined&&!esId(req.query.responsable_id))return fallo(res,400,'Filtros inválidos',['responsable_id']);
  const r=await repositorio.listar({...v.filtros,fecha_desde:req.query.fecha_desde,fecha_hasta:req.query.fecha_hasta,responsable_id:req.query.responsable_id},true);
  res.set('X-Total-Count',String(r.total)).json(r.datos);
 }));
 app.get('/incidencias/:incidencia_id',validarId,asincrona(async(req,res)=>{const d=await repositorio.obtener(req.params.incidencia_id);return d?res.json(d):fallo(res,404,'Incidencia no encontrada');}));
 app.put('/incidencias/:incidencia_id/asignacion',validarId,asincrona(async(req,res)=>{
  const {tecnico_id,tecnico_nombre,proveedor_id,orden_id}=req.body||{};
  if(!esId(tecnico_id))return fallo(res,400,'Datos inválidos o faltantes',['tecnico_id']);
  const d=await repositorio.obtener(req.params.incidencia_id);if(!d)return fallo(res,404,'Incidencia no encontrada');
  if(d.estado==='Solucionado')return fallo(res,409,'No se puede asignar una incidencia solucionada');
  const fecha=new Date();
  const out=await repositorio.actualizar(req.params.incidencia_id,{tecnico_id,tecnico_asignado:{usuario_id:tecnico_id,nombre:esTexto(tecnico_nombre,120)?tecnico_nombre.trim():''},proveedor_id:proveedor_id||null,orden_id:orden_id||null,fecha_asignacion:fecha,$push:{historial_estados:{estado:d.estado,fecha,usuario_id:actor(req),accion:'Técnico asignado'}}});
  res.json(out);
 }));
 app.patch('/incidencias/:incidencia_id/estado',validarId,asincrona(async(req,res)=>{
  const d=await repositorio.obtener(req.params.incidencia_id);if(!d)return fallo(res,404,'Incidencia no encontrada');
  if(!tecnicoAsignado(req,res,d))return;
  if(req.body?.estado!=='En proceso')return fallo(res,400,'El estado permitido es En proceso',['estado']);
  if(d.estado!=='Pendiente')return fallo(res,409,'La incidencia no está Pendiente');
  const fecha=new Date(),comentario=esTexto(req.body.comentario,500)?req.body.comentario.trim():'';
  res.json(await repositorio.actualizar(req.params.incidencia_id,{estado:'En proceso',$push:{historial_estados:{estado:'En proceso',fecha,usuario_id:actor(req),comentario,accion:'Trabajo iniciado'}}}));
 }));
 app.post('/incidencias/:incidencia_id/cierre',validarId,recibir.fields([{name:'foto_antes',maxCount:1},{name:'foto_despues',maxCount:1}]),asincrona(async(req,res)=>{
  const d=await repositorio.obtener(req.params.incidencia_id);if(!d)return fallo(res,404,'Incidencia no encontrada');
  if(!tecnicoAsignado(req,res,d))return;
  if(d.estado!=='En proceso')return fallo(res,409,'La incidencia debe estar En proceso');
  const antes=req.files?.foto_antes?.[0],despues=req.files?.foto_despues?.[0];
  if(!antes||!despues)return fallo(res,400,'Se requieren foto_antes y foto_despues',['foto_antes','foto_despues']);
  const [foto_antes,foto_despues]=await guardar([antes,despues]),fecha=new Date();
  res.json(await repositorio.actualizar(req.params.incidencia_id,{estado:'Solucionado',foto_antes,foto_despues,resumen_reparacion:typeof req.body.resumen_reparacion==='string'?req.body.resumen_reparacion.trim():'',fecha_solucion:fecha,$push:{historial_estados:{estado:'Solucionado',fecha,usuario_id:actor(req),accion:'Incidencia cerrada'}}}));
 }));
 app.post('/incidencias/:incidencia_id/reapertura',validarId,asincrona(async(req,res)=>{
  const d=await repositorio.obtener(req.params.incidencia_id);if(!d)return fallo(res,404,'Incidencia no encontrada');
  if(d.estado!=='Solucionado')return res.json(d);
  const fecha=new Date();
  res.json(await repositorio.actualizar(req.params.incidencia_id,{estado:'En proceso',foto_antes:null,foto_despues:null,fecha_solucion:null,resumen_reparacion:null,$push:{historial_estados:{estado:'En proceso',fecha,accion:'Reapertura por compensación'}}}));
 }));
 app.get('/estadisticas/incidencias',asincrona(async(req,res)=>{
  if(!['tipo','ubicacion','estado'].includes(req.query.agrupar_por))return fallo(res,400,'agrupar_por debe ser tipo, ubicacion o estado',['agrupar_por']);
  const fechas=validarFechas(req.query);if(fechas.length)return fallo(res,400,'Fechas inválidas',fechas);
  res.json(await repositorio.estadisticas(req.query));
 }));
 app.get('/estadisticas/zonas',asincrona(async(req,res)=>{
  const ubicaciones=Array.isArray(req.query.ubicaciones)?req.query.ubicaciones:String(req.query.ubicaciones||'').split(',').map(x=>x.trim()).filter(Boolean);
  if(ubicaciones.length<2||ubicaciones.some(x=>!esTexto(x,200)))return fallo(res,400,'Indique al menos dos ubicaciones válidas',['ubicaciones']);
  const fechas=validarFechas(req.query);if(fechas.length)return fallo(res,400,'Fechas inválidas',fechas);
  res.json(await repositorio.zonas({...req.query,ubicaciones}));
 }));
 app.use((req,res)=>fallo(res,404,'Ruta no encontrada'));
 app.use((err,req,res,next)=>{
  if(err.type==='entity.parse.failed')return fallo(res,400,'El cuerpo no es un JSON válido');
  if(err.message&&err.message.startsWith('Solo se aceptan'))return fallo(res,400,err.message);
  if(err instanceof multer.MulterError)return fallo(res,400,err.code==='LIMIT_FILE_SIZE'?'Cada imagen debe pesar máximo 5 MB':'Archivos o campos exceden los límites');
  console.error(err);res.status(500).json({error:'Error interno del servicio'});
 });
 return app;
}
module.exports={crearApp};
