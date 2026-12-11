# Backend Veterinaria San Marcos

API RESTful para el sistema de gestión integral de la Veterinaria San Marcos, desarrollada con Node.js, Express, Sequelize y PostgreSQL (AWS RDS), con autenticación mediante JWT y control de acceso basado en roles (`dueno_mascota`, `recepcionista`, `administrador`).

## Enlaces del proyecto y despliegue
- **Repositorio Frontend:** https://github.com/ItaloCarmonaM/Ev2_vet_san_marcos
- **Documentación API (Swagger):** http://3.229.45.167:3000/api/docs/
- **API Base URL (AWS EC2):** `http://3.229.45.167:3000/api/v1`
- **Aplicación Frontend (AWS EC2):** http://3.90.107.107:5173

## Integrantes
- Ítalo Carmona (`ItaloCarmonaM`)
- Camilo Peña (`lokiinsano` / `archivohtml`)
- Matías Yañez (`Matiasytorres`)

## Tecnologías
- **Runtime y Framework:** Node.js + Express 5
- **Base de Datos y ORM:** PostgreSQL (AWS RDS, conexión SSL) + Sequelize
- **Seguridad:** JSON Web Token (`jsonwebtoken`, HS256) + `bcryptjs` (hash de contraseñas, costo 12) + RBAC por middleware
- **Documentación:** Swagger UI (`swagger-ui-express` / `swagger-jsdoc`)
- **Pruebas:** `node --test` (módulo nativo de Node)
- **Infraestructura:** Despliegue en instancias AWS EC2 (Ubuntu)

---
## Estructura del proyecto

```
src/
├── config/        database.js, swagger.js
├── controllers/   Auth, Usuarios, Categorias, Servicios, Citas, Mascotas, Panel
├── database/      schema.sql
├── dto/           reglas.js (validaciones reutilizables)
├── middleware/    AuthMiddleware.js (verificarToken, permitirRoles), ErrorMiddleware.js
├── models/        Usuario, Categoria, Servicio, Mascota, Cita, Atencion, Vacuna, index.js
├── routes/        una por recurso, con comentarios @swagger
├── services/      lógica de negocio (Auth, Usuarios, Categorias, Servicios, Citas,
│                  Mascotas, FichaClinica, Panel)
├── utils/         horario, disponibilidad, precios, vacunas, errores (+ pruebas)
└── app.js
server.js          punto de entrada
```

## Modelo de Datos (Diagrama Entidad-Relación)

El esquema relacional incorpora gestión de usuarios con teléfono de contacto, categorías dinámicas para el catálogo de servicios, ciclo completo de citas (incluyendo propuestas de reagendamiento y precio final), ficha clínica de atenciones y control preventivo de vacunas:

```mermaid
erDiagram
    USUARIOS ||--o{ MASCOTAS : "posee"
    USUARIOS ||--o{ ATENCIONES : "registra"
    USUARIOS ||--o{ VACUNAS : "registra"
    CATEGORIAS ||--o{ SERVICIOS : "agrupa"
    SERVICIOS ||--o{ CITAS : "se agenda en"
    MASCOTAS ||--o{ CITAS : "asiste a"
    MASCOTAS ||--o{ ATENCIONES : "recibe"
    MASCOTAS ||--o{ VACUNAS : "tiene registro"

    USUARIOS {
        int id PK
        string nombre
        string email UK
        string telefono
        string password_hash
        enum rol
        boolean activo
    }

    CATEGORIAS {
        int id PK
        string nombre UK
        string descripcion
    }

    SERVICIOS {
        int id PK
        string codigo UK
        string nombre
        int categoria_id FK
        string especie
        string duracion
        int precio
        string observaciones
    }

    MASCOTAS {
        int id PK
        int usuario_id FK
        string nombre
        string especie
        string raza
        date fecha_nacimiento
        decimal peso_kg
        boolean activo
    }

    CITAS {
        int id PK
        int mascota_id FK
        int servicio_id FK
        date fecha
        time hora
        string estado
        string motivo
        int precio_final
        date propuesta_fecha
        time propuesta_hora
        string propuesta_nota
    }

    ATENCIONES {
        int id PK
        int mascota_id FK
        int registrado_por FK
        date fecha
        string motivo
        string diagnostico
        string tratamiento
        string medicamentos
        date proximo_control
    }

    VACUNAS {
        int id PK
        int mascota_id FK
        int registrado_por FK
        string nombre
        date fecha_aplicacion
        date proxima_dosis
    }
```

---

## Diagrama de Secuencia (Solicitud, Confirmación y Atención de Cita)

```mermaid
sequenceDiagram
    actor Cliente as Dueño de Mascota
    actor Staff as Recepcionista / Admin
    participant API as Backend Express (/api/v1)
    participant DB as PostgreSQL (AWS RDS)

    Cliente->>API: POST /auth/login (credenciales)
    API->>DB: Verifica usuario activo y hash bcrypt
    DB-->>API: Usuario válido (rol: dueno_mascota)
    API-->>Cliente: 200 OK { accessToken (JWT) }

    Cliente->>API: POST /citas (Bearer JWT, mascota, servicio, fecha, hora, motivo)
    API->>DB: Valida horario, bloque libre y calcula precio_final
    DB-->>API: Cita creada (estado: Pendiente)
    API-->>Cliente: 201 Created { cita }
    Cliente->>API: GET /citas/:id
    API-->>Cliente: 200 OK { comprobante C-000012, estado, precio_final }

    alt Recepción confirma
        Staff->>API: PATCH /citas/:id/estado (estado: Confirmada)
        API->>DB: Verifica que no haya otra cita Confirmada en el bloque
        DB-->>API: Cita Confirmada (409 si el bloque está ocupado)
        API-->>Staff: 200 OK { cita }
    else Recepción propone otro horario
        Staff->>API: POST /citas/:id/propuesta (fecha, hora, nota)
        API->>DB: Reserva el horario propuesto (estado: Propuesta)
        API-->>Staff: 200 OK { cita con propuesta }
        Cliente->>API: PATCH /citas/:id/respuesta (aceptar | rechazar)
        API->>DB: aceptar → Confirmada en el nuevo horario / rechazar → Cancelada
        API-->>Cliente: 200 OK { cita }
    end

    Staff->>API: PATCH /citas/:id/estado (estado: Completada)
    API-->>Staff: 200 OK { cita }
    Staff->>API: POST /mascotas/:id/atenciones y /vacunas
    API->>DB: Guarda atención clínica y vacuna con próxima dosis
    API-->>Staff: 201 Created
    Cliente->>API: GET /mascotas/alertas-vacunas
    API-->>Cliente: 200 OK { resumen, alertas }
```

---

## Endpoints Implementados

Detalle completo (parámetros, cuerpos y respuestas) en Swagger: `/api/docs/`. En las tablas, "JWT" significa cualquier usuario autenticado.

### Salud y Monitoreo
| Operación | Método y Ruta | Acceso |
| :--- | :--- | :--- |
| Verificar estado del servidor | `GET /api/v1/health` | Público |

### Autenticación y Sesión
| Operación | Método y Ruta | Acceso |
| :--- | :--- | :--- |
| Inicio de sesión con JWT | `POST /api/v1/auth/login` | Público |
| Registro de cliente (`dueno_mascota`) | `POST /api/v1/auth/register` | Público |
| Obtener perfil autenticado | `GET /api/v1/auth/me` | JWT |
| Actualizar perfil propio (nombre, correo, teléfono) | `PATCH /api/v1/auth/me` | JWT |

### Gestión de Usuarios e Historial
| Operación | Método y Ruta | Acceso |
| :--- | :--- | :--- |
| Listar usuarios | `GET /api/v1/usuarios` | `administrador` |
| Crear usuario con rol | `POST /api/v1/usuarios` | `administrador` |
| Ver usuario | `GET /api/v1/usuarios/:id` | JWT (el propio usuario o administrador) |
| Modificar datos propios | `PUT /api/v1/usuarios/:id` | JWT (el propio usuario o administrador) |
| Editar datos de un usuario | `PATCH /api/v1/usuarios/:id` | `administrador` |
| Desactivar usuario (eliminación lógica) | `DELETE /api/v1/usuarios/:id` | `administrador` |
| Cambiar rol | `PATCH /api/v1/usuarios/:id/rol` | `administrador` |
| Activar / desactivar | `PATCH /api/v1/usuarios/:id/estado` | `administrador` |
| Historial y resumen de citas por usuario | `GET /api/v1/usuarios/:id/citas` | `administrador`, `recepcionista` y el propio usuario |

### Categorías y Catálogo de Servicios
| Operación | Método y Ruta | Acceso |
| :--- | :--- | :--- |
| Listar categorías con conteo de servicios | `GET /api/v1/categorias` | Público |
| Crear categoría | `POST /api/v1/categorias` | `administrador` |
| Actualizar categoría | `PUT /api/v1/categorias/:id` | `administrador` |
| Eliminar categoría (`409` si tiene servicios) | `DELETE /api/v1/categorias/:id` | `administrador` |
| Listar servicios (filtros `categoria_id` o `categoria`) | `GET /api/v1/servicios` | Público |
| Crear servicio (`categoria_id`, código `SRV-XXX`) | `POST /api/v1/servicios` | `administrador` |
| Actualizar servicio | `PUT /api/v1/servicios/:id` | `administrador` |
| Eliminar servicio (`409` si tiene citas) | `DELETE /api/v1/servicios/:id` | `administrador` |

### Gestión de Citas y Reglas de Negocio
| Operación | Método y Ruta | Acceso |
| :--- | :--- | :--- |
| Bloques horarios ocupados (solo fecha y hora) | `GET /api/v1/citas/ocupadas` | Público |
| Disponibilidad de los próximos 7 días (`Normal`, `Reducida`, `Crítica`, `Sin disponibilidad`) | `GET /api/v1/citas/disponibilidad` | Público |
| Listar citas (dueño: propias; personal: todas) | `GET /api/v1/citas` | JWT |
| Solicitar nueva cita (nace `Pendiente`) | `POST /api/v1/citas` | JWT (uso previsto: `dueno_mascota`) |
| Comprobante de una cita (`C-000012`) | `GET /api/v1/citas/:id` | JWT (el dueño solo las suyas) |
| Cambiar estado (valida transición y conflicto `409`) | `PATCH /api/v1/citas/:id/estado` | `administrador`, `recepcionista` |
| Proponer otro horario (estado `Propuesta`) | `POST /api/v1/citas/:id/propuesta` | `administrador`, `recepcionista` |
| Aceptar o rechazar la propuesta | `PATCH /api/v1/citas/:id/respuesta` | `dueno_mascota` (dueño de la cita) |

### Mascotas, Ficha Clínica y Vacunas
| Operación | Método y Ruta | Acceso |
| :--- | :--- | :--- |
| Listar mascotas activas (propias o todas según rol) | `GET /api/v1/mascotas` | JWT |
| Registrar mascota (el personal indica `usuario_id` del dueño) | `POST /api/v1/mascotas` | JWT |
| Ver / modificar mascota | `GET`, `PUT /api/v1/mascotas/:id` | JWT (el dueño solo las suyas) |
| Eliminar mascota (lógica; `409` si tiene citas pendientes o confirmadas) | `DELETE /api/v1/mascotas/:id` | JWT (el dueño solo las suyas) |
| Ficha clínica completa (datos, atenciones, vacunas con estado y resumen) | `GET /api/v1/mascotas/:id/ficha` | JWT (el dueño solo las suyas) |
| Historial de atenciones | `GET /api/v1/mascotas/:id/atenciones` | JWT (el dueño solo las suyas) |
| Registrar atención (diagnóstico, tratamiento, medicamentos, próximo control) | `POST /api/v1/mascotas/:id/atenciones` | `administrador`, `recepcionista` |
| Modificar atención | `PUT /api/v1/mascotas/:id/atenciones/:atencionId` | `administrador`, `recepcionista` |
| Eliminar atención | `DELETE /api/v1/mascotas/:id/atenciones/:atencionId` | `administrador` |
| Vacunas de la mascota con su estado | `GET /api/v1/mascotas/:id/vacunas` | JWT (el dueño solo las suyas) |
| Registrar vacuna | `POST /api/v1/mascotas/:id/vacunas` | `administrador`, `recepcionista` |
| Modificar vacuna | `PUT /api/v1/mascotas/:id/vacunas/:vacunaId` | `administrador`, `recepcionista` |
| Eliminar vacuna | `DELETE /api/v1/mascotas/:id/vacunas/:vacunaId` | `administrador` |
| Alertas de vacunas vencidas o próximas a vencer | `GET /api/v1/mascotas/alertas-vacunas` | JWT (el dueño ve las suyas; el personal, todas) |

### Panel Administrativo y Reportes
| Operación | Método y Ruta | Acceso |
| :--- | :--- | :--- |
| Resumen operativo (citas, disponibilidad, pacientes, catálogo, usuarios) | `GET /api/v1/panel/resumen` | `administrador`, `recepcionista` |
| Ítems críticos: días con disponibilidad reducida, pendientes y propuestas sin respuesta (`?dias=1..30`) | `GET /api/v1/panel/items-criticos` | `administrador`, `recepcionista` |
| Reporte de atenciones por período | `GET /api/v1/panel/reportes/atenciones` | `administrador`, `recepcionista` |
| Reporte de pacientes nuevos por período | `GET /api/v1/panel/reportes/pacientes-nuevos` | `administrador`, `recepcionista` |
| Reporte de citas por estado y servicio (ingresos solo para `administrador`) | `GET /api/v1/panel/reportes/citas` | `administrador`, `recepcionista` |

---
## Reglas de negocio principales

- **Horario de atención:** lunes a viernes 09:00-19:00, sábado 09:00-14:00, domingo cerrado, en bloques de 30 minutos (hora de Chile). La consulta de urgencia (`SV002`) se atiende cualquier día y a cualquier hora.
- **Recargo de urgencia:** $10.000 cuando la cita de `SV002` cae fuera del horario de atención; el servidor calcula `precio_final`.
- **Bloques únicos:** no se crea una cita en un bloque ocupado (`409`) y no pueden existir dos citas `Confirmadas` en el mismo bloque (índice único parcial en la base de datos). El horario propuesto queda reservado mientras el dueño responde.
- **Estados de cita:** `Pendiente → Confirmada | Cancelada`, `Confirmada → Completada | Cancelada`, `Propuesta → Cancelada`. A `Propuesta` solo se llega con `POST /citas/:id/propuesta`.
- **Disponibilidad:** `Normal` (50 % o más de bloques libres), `Reducida` (20 % a menos de 50 %), `Crítica` (menos de 20 % con algún bloque libre) y `Sin disponibilidad`.
- **Vacunas:** `Vencida` si la próxima dosis ya pasó, `Próxima a vencer` si faltan 30 días o menos, `Al día` en otro caso, y `Reemplazada` si existe una aplicación más reciente de la misma vacuna (no genera alertas).
- **Roles:** el servidor asigna siempre `dueno_mascota` en el registro; el rol se lee de la base de datos en cada petición. El dueño solo accede a sus mascotas, citas y fichas (`403`). Recepción no administra usuarios (`403`). Un administrador no puede cambiar su propio rol ni desactivar su cuenta (`409`).
- **Eliminación lógica:** usuarios y mascotas se desactivan y conservan su historial.

## Respuestas de error

Todas las respuestas de error usan `{ "mensaje": "...", "detalles": ["..."] }` con los códigos `400` (datos inválidos), `401` (sin credenciales válidas o cuenta inactiva), `403` (rol insuficiente o datos de otra persona), `404` (recurso inexistente), `409` (conflicto de negocio) y `500` (sin detalles internos).

---
## Requisitos de configuración

- Node.js 20 o superior y npm.
- PostgreSQL accesible por red (en el despliegue, AWS RDS con SSL).
- Variables de entorno en un archivo `.env` (no se versiona; ver `.env.example`).

## Configuración y ejecución local

1. **Instalar dependencias:**
   ```bash
   npm install
   ```

2. **Configurar variables de entorno:**
   Crea un archivo `.env` en la raíz del proyecto con las siguientes variables:
   ```env
   PORT=3000
   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=veterinaria_san_marcos
   DB_USER=postgres
   DB_PASSWORD=tu_password
   JWT_SECRET=clave_secreta_de_al_menos_32_caracteres
   JWT_EXPIRES_IN=8h
   CORS_ORIGINS=http://localhost:5173
   ```
   
3. **Preparar la base de datos:**
   - Crear la base PostgreSQL vacía.
   - Ejecutar `src/database/schema.sql` (tablas, restricciones, índice único de citas confirmadas y catálogo inicial de servicios).
   - Crear el primer administrador: registrar una cuenta con `POST /auth/register` y ejecutar una vez:
     ```sql
     UPDATE usuarios SET rol = 'administrador' WHERE email = '<correo>';
     ```
   - Usar solo datos ficticios de personas para las pruebas.

4. **Iniciar el servidor:**
   ```bash
   npm start
   ```

5. **Verificar funcionamiento:**
   - Health check: `http://localhost:3000/api/v1/health`
   - Documentación Swagger UI: `http://localhost:3000/api/docs/`
   - Para probar rutas protegidas en Swagger: `POST /auth/login`, copiar `accessToken`, pulsar **Authorize** y pegarlo.
