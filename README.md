# Backend Veterinaria San Marcos

API RESTful del **Grupo 2** para el sistema de gestión integral de la Veterinaria San Marcos, desarrollada con Node.js, Express, Sequelize y PostgreSQL (AWS RDS), con autenticación mediante JWT y control de acceso basado en roles (`dueno_mascota`, `recepcionista`, `administrador`).

## Enlaces del proyecto y despliegue
- **Repositorio Frontend:** https://github.com/ItaloCarmonaM/Ev2_vet_san_marcos
- **Repositorio Backend:** https://github.com/Matiasytorres/backend_vet_san_marcos
- **Documentación API (Swagger):** http://3.229.45.167:3000/api/docs/
- **API Base URL (AWS EC2):** `http://3.229.45.167:3000/api/v1`
- **Aplicación Frontend (AWS EC2):** http://3.90.107.107:5173

## Integrantes
- Ítalo Carmona (`ItaloCarmonaM`)
- Camilo Peña (`lokiinsano` / `archivohtml`)
- Matías Yañez (`Matiasytorres`)

## Tecnologías
- **Runtime y Framework:** Node.js + Express
- **Base de Datos y ORM:** PostgreSQL (AWS RDS) + Sequelize
- **Seguridad:** JSON Web Token (`jsonwebtoken`) + `bcryptjs` (hash de contraseñas) + RBAC por middleware
- **Documentación:** Swagger UI (`swagger-ui-express` / `swagger-jsdoc`)
- **Infraestructura:** Despliegue en instancias AWS EC2 (Ubuntu) con CORS configurado

---

## Modelo de Datos (Diagrama Entidad-Relación)

El esquema relacional incorpora gestión de usuarios con teléfono de contacto, categorías dinámicas para el catálogo de servicios, ciclo completo de citas (incluyendo propuestas de reagendamiento y precio final), ficha clínica de atenciones y control preventivo de vacunas:

```mermaid
erDiagram
    USUARIOS ||--o{ MASCOTAS : "posee"
    USUARIOS ||--o{ CITAS : "solicita / gestiona"
    CATEGORIAS ||--o{ SERVICIOS : "agrupa"
    SERVICIOS ||--o{ CITAS : "se agenda en"
    MASCOTAS ||--o{ CITAS : "asiste a"
    MASCOTAS ||--o{ ATENCIONES : "recibe"
    MASCOTAS ||--o{ VACUNAS : "tiene registro"
    CITAS ||--o| ATENCIONES : "genera"

    USUARIOS {
        int id PK
        string nombre
        string email UK
        string password_hash
        string telefono
        enum rol
        boolean activo
    }

    CATEGORIAS {
        int id PK
        string nombre UK
        text descripcion
    }

    SERVICIOS {
        int id PK
        string codigo UK
        string nombre
        int categoria_id FK
        string especie
        string duracion
        int precio
        text observaciones
    }

    MASCOTAS {
        int id PK
        int usuario_id FK
        string nombre
        string especie
        string raza
        date fecha_nacimiento
        decimal peso_kg
    }

    CITAS {
        int id PK
        int usuario_id FK
        int mascota_id FK
        int servicio_id FK
        date fecha
        time hora
        enum estado
        date fecha_propuesta
        time hora_propuesta
        int precio_final
        text motivo
    }

    ATENCIONES {
        int id PK
        int mascota_id FK
        int cita_id FK
        int veterinario_id FK
        date fecha
        text diagnostico
        text tratamiento
        text observaciones
    }

    VACUNAS {
        int id PK
        int mascota_id FK
        string nombre_vacuna
        date fecha_aplicacion
        date proxima_dosis
        string lote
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
    API->>DB: Verifica usuario y hash bcrypt
    DB-->>API: Usuario válido (rol: dueno_mascota)
    API-->>Cliente: 200 OK { accessToken (JWT) }

    Cliente->>API: POST /citas (Bearer JWT, mascota, servicio, fecha, hora)
    API->>DB: Valida disponibilidad horaria y crea cita (estado: Pendiente)
    DB-->>API: Registro de cita creada
    API-->>Cliente: 201 Created { cita }

    Staff->>API: PATCH /citas/:id/estado (Bearer JWT, estado: Confirmada)
    API->>DB: Verifica conflicto de bloque horario (409 si está ocupado)
    DB-->>API: Cita actualizada a Confirmada
    API-->>Staff: 200 OK { cita }

    Staff->>API: PATCH /citas/:id/estado (estado: Completada)
    API->>DB: Registra atención clínica y finaliza cita
    DB-->>API: Cita Completada
    API-->>Staff: 200 OK { cita }
```

---

## Endpoints Implementados

### Salud y Monitoreo
| Operación | Método y Ruta | Acceso | Estado |
| :--- | :--- | :--- | :--- |
| Verificar estado del servidor y BD | `GET /api/v1/health` | Público | Listo |

### Autenticación y Sesión
| Operación | Método y Ruta | Acceso | Estado |
| :--- | :--- | :--- | :--- |
| Inicio de sesión con JWT | `POST /api/v1/auth/login` | Público | Listo |
| Registro de cliente (`dueno_mascota`) | `POST /api/v1/auth/register` | Público | Listo |
| Obtener perfil autenticado | `GET /api/v1/auth/me` | Autenticado (JWT) | Listo |
| Actualizar perfil propio | `PATCH /api/v1/auth/me` | Autenticado (JWT) | Listo |

### Gestión de Usuarios e Historial
| Operación | Método y Ruta | Acceso | Estado |
| :--- | :--- | :--- | :--- |
| Listar usuarios | `GET /api/v1/usuarios` | `administrador` | Listo |
| Crear usuario con rol | `POST /api/v1/usuarios` | `administrador` | Listo |
| Editar datos de usuario | `PATCH /api/v1/usuarios/:id` | `administrador` | Listo |
| Cambiar rol de usuario | `PATCH /api/v1/usuarios/:id/rol` | `administrador` | Listo |
| Activar / desactivar usuario | `PATCH /api/v1/usuarios/:id/estado` | `administrador` | Listo |
| Historial y resumen de citas por usuario | `GET /api/v1/usuarios/:id/citas` | `administrador`, `recepcionista` | Listo |

### Categorías y Catálogo de Servicios
| Operación | Método y Ruta | Acceso | Estado |
| :--- | :--- | :--- | :--- |
| Listar categorías con conteo de servicios | `GET /api/v1/categorias` | Público | Listo |
| Crear categoría | `POST /api/v1/categorias` | `administrador` | Listo |
| Actualizar categoría | `PUT /api/v1/categorias/:id` | `administrador` | Listo |
| Eliminar categoría (valida servicios asociados `409`) | `DELETE /api/v1/categorias/:id` | `administrador` | Listo |
| Listar servicios | `GET /api/v1/servicios` | Público | Listo |
| Crear servicio (`categoria_id`, código `SRV-XXX`) | `POST /api/v1/servicios` | `administrador` | Listo |
| Actualizar servicio | `PUT /api/v1/servicios/:id` | `administrador` | Listo |
| Eliminar servicio | `DELETE /api/v1/servicios/:id` | `administrador` | Listo |

### Gestión de Citas y Reglas de Negocio
| Operación | Método y Ruta | Acceso | Estado |
| :--- | :--- | :--- | :--- |
| Listar citas (todas o propias según rol) | `GET /api/v1/citas` | Autenticado (JWT) | Listo |
| Consultar bloques horarios ocupados | `GET /api/v1/citas/ocupadas` | Público / Autenticado | Listo |
| Disponibilidad de los próximos 7 días (`Normal`, `Reducida`, `Crítica`, `Sin disponibilidad`) | `GET /api/v1/citas/disponibilidad` | Público | Listo |
| Solicitar nueva cita | `POST /api/v1/citas` | `dueno_mascota` | Listo |
| Cambiar estado / reagendar (valida conflicto `409`) | `PATCH /api/v1/citas/:id/estado` | `administrador`, `recepcionista` | Listo |

### Pacientes, Ficha Clínica y Vacunas
| Operación | Método y Ruta | Acceso | Estado |
| :--- | :--- | :--- | :--- |
| Listar mascotas (propias o todas según rol) | `GET /api/v1/mascotas` | Autenticado (JWT) | Listo |
| Obtener detalle y ficha clínica de mascota | `GET /api/v1/mascotas/:id` | Autenticado (JWT) | Listo |
| Registrar atención médica | `POST /api/v1/atenciones` | `administrador`, `recepcionista` | Listo |
| Listar / registrar vacunas | `GET` / `POST /api/v1/vacunas` | Autenticado (JWT) | Listo |

### Panel Administrativo y Reportes
| Operación | Método y Ruta | Acceso | Estado |
| :--- | :--- | :--- | :--- |
| Resumen operativo (KPIs del día y alertas) | `GET /api/v1/panel/resumen` | `administrador`, `recepcionista` | En integración |
| Ítems críticos (vacunas vencidas / próximas) | `GET /api/v1/panel/items-criticos` | `administrador`, `recepcionista` | En integración |
| Reportes de atenciones, citas y pacientes nuevos | `GET /api/v1/panel/reportes/*` | `administrador`, `recepcionista` | En integración |

---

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

3. **Iniciar el servidor:**
   ```bash
   npm start
   ```

4. **Verificar funcionamiento:**
   - Health check: `http://localhost:3000/api/v1/health`
   - Documentación Swagger UI: `http://localhost:3000/api/docs/`