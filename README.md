# ms-incidencias

Microservicio para reportar, consultar y gestionar el ciclo de vida de incidencias. Su base lógica es `incidencias_db`, colección `incidencias`. No guarda costos; `api-bff` los compone desde `ms-finanzas`.

## Endpoints

| Método y ruta | Acción |
|---|---|
| `GET /ping`, `GET /health` | Estado del servicio y MongoDB |
| `POST /incidencias` | Reportar; multipart opcional con archivos `fotos` |
| `GET /incidencias` | Listar y filtrar por estado, tipo, prioridad, ubicación, reportado_por o tecnico_id |
| `GET /incidencias/{incidencia_id}` | Consultar detalle |
| `PUT /incidencias/{incidencia_id}/asignacion` | Asignar técnico (y referencias opcionales a proveedor/orden) |
| `PATCH /incidencias/{incidencia_id}/estado` | Iniciar trabajo; solo el técnico asignado |
| `POST /incidencias/{incidencia_id}/cierre` | Cerrar con `foto_antes`, `foto_despues` y `resumen_reparacion` |
| `POST /incidencias/{incidencia_id}/reapertura` | Compensar un cierre fallido; idempotente |
| `GET /incidencias/historial` | Reparaciones solucionadas con filtros |
| `GET /estadisticas/incidencias` | Conteo por tipo, ubicación o estado |
| `GET /estadisticas/zonas` | Comparación de dos o más ubicaciones |

Todos los parámetros, enum y respuestas están en [openapi.yaml](openapi.yaml). No hay endpoint DELETE en el contrato: las incidencias se conservan con historial.

## Seguridad entre servicios

Los endpoints de negocio son internos y los llama `api-bff`. El BFF valida JWT y rol. Si `CLAVE_INTERNA` está configurada, enviar `x-clave-interna`. El BFF debe reenviar `x-usuario-id` del JWT en las acciones; A-06 también usa `x-usuario-nombre` opcional. El microservicio comprueba que el ID que inicia o cierra el trabajo sea el del técnico asignado.

## Fotos

Se aceptan imágenes JPEG, PNG y WEBP de hasta 5 MB por archivo. Con `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET`, se guardan en Cloudinary. Sin esas credenciales, se guardan localmente bajo `uploads/` para desarrollo. Docker conserva las imágenes locales en un volumen.

## Arranque local con Docker

Desde esta carpeta:

```bash
docker compose up -d --build
docker compose ps
```

Directo: `http://localhost:5002`. MongoDB para Compass: `mongodb://localhost:27018/incidencias_db`. Por Traefik del paraguas: `http://localhost:9080/ms-incidencias`.

Para el acceso directo de desarrollo, `CLAVE_INTERNA` está vacía por defecto. Si la defines, envía la cabecera correspondiente. Para reportar y avanzar una incidencia, envía también `x-usuario-id` con un ID Mongo válido; el ID del técnico debe coincidir con el asignado.

## Variables

Copia `.env.example` a `.env` si vas a usar Cloudinary o una clave interna. No subas secretos.
