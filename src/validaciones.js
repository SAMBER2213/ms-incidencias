const ESTADOS = ['Pendiente', 'En proceso', 'Solucionado'];
const PRIORIDADES = ['Baja', 'Media', 'Alta'];
const TIPOS = ['eléctrica', 'plomería', 'ascensor', 'otra'];
const esTexto = (v, max = 500) => typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max;
const esId = (v) => typeof v === 'string' && /^[a-f0-9]{24}$/i.test(v);
function validarReporte(body = {}) {
 const campos = [];
 for (const campo of ['titulo','descripcion','ubicacion']) if (!esTexto(body[campo], campo === 'descripcion' ? 3000 : 200)) campos.push(campo);
 if (body.tipo !== undefined && !TIPOS.includes(body.tipo)) campos.push('tipo');
 if (body.prioridad !== undefined && !PRIORIDADES.includes(body.prioridad)) campos.push('prioridad');
 return campos.length ? { campos } : { datos: { titulo:body.titulo.trim(), descripcion:body.descripcion.trim(), ubicacion:body.ubicacion.trim(), tipo:body.tipo||'otra', prioridad:body.prioridad||'Media' } };
}
function validarFiltros(q = {}) {
 const campos=[], filtros={pagina:1,limite:20};
 if(q.estado!==undefined) ESTADOS.includes(q.estado)?filtros.estado=q.estado:campos.push('estado');
 if(q.tipo!==undefined) TIPOS.includes(q.tipo)?filtros.tipo=q.tipo:campos.push('tipo');
 if(q.prioridad!==undefined) PRIORIDADES.includes(q.prioridad)?filtros.prioridad=q.prioridad:campos.push('prioridad');
 for(const campo of ['ubicacion','reportado_por','tecnico_id']) {
  if(q[campo]===undefined) continue;
  if(campo==='ubicacion'?esTexto(q[campo],200):esId(q[campo])) filtros[campo]=q[campo].trim(); else campos.push(campo);
 }
 for(const [campo,max] of [['pagina',100000],['limite',100]]) {
  if(q[campo]===undefined) continue;
  const n=Number(q[campo]); if(Number.isInteger(n)&&n>=1&&n<=max) filtros[campo]=n; else campos.push(campo);
 }
 return campos.length?{campos}:{filtros};
}
function validarFechas(q={}) {
 const campos=[];
 for(const c of ['fecha_desde','fecha_hasta']) if(q[c]!==undefined&&(!/^\d{4}-\d{2}-\d{2}$/.test(q[c])||Number.isNaN(Date.parse(q[c])))) campos.push(c);
 if(q.fecha_desde&&q.fecha_hasta&&q.fecha_desde>q.fecha_hasta) campos.push('fecha_desde','fecha_hasta');
 return campos;
}
module.exports={ESTADOS,PRIORIDADES,TIPOS,esTexto,esId,validarReporte,validarFiltros,validarFechas};
