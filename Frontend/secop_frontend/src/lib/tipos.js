// lib/tipos.js — contratos (JSDoc) de lo que devuelve el backend.
// Por qué: el front consume REST sin esquema; un campo mal escrito solo
// explota en runtime. Estos typedefs documentan la forma real, habilitan
// IntelliSense en el editor y sirven de base si algún día se migra a TS.
// Uso: @returns {Promise<import("./tipos.js").Radar[]>}

/**
 * Contrato SECOP II (solo los campos que usa el front).
 * @typedef {Object} Contrato
 * @property {string} id_contrato
 * @property {string} [nombre_entidad]
 * @property {string} [nit_entidad]
 * @property {string} [ciudad]
 * @property {string} [departamento]
 * @property {string} [orden]
 * @property {string} [sector]
 * @property {string} [modalidad]
 * @property {string} [estado_contrato]
 * @property {string} [codigo_categoria_principal]
 * @property {string|number|null} [valor_contrato]
 * @property {string} [fecha_firma]
 * @property {string} [contratista_nombre]
 * @property {string} [contratista_nit]
 * @property {string} [descripcion_del_proceso]
 */

/**
 * Respuesta DRF paginada.
 * @template T
 * @typedef {Object} Paginado
 * @property {number} count
 * @property {string|null} next
 * @property {string|null} previous
 * @property {T[]} results
 */

/**
 * Radar de oportunidades.
 * @typedef {Object} Radar
 * @property {number} id
 * @property {string} departamento_objetivo
 * @property {string} palabras_clave
 * @property {number|null} [rango_cuantia_min]
 * @property {number|null} [rango_cuantia_max]
 * @property {Record<string, string>} [filtros_extras]
 * @property {boolean} activo
 */

/**
 * Oportunidad detectada por un radar.
 * @typedef {Object} Oportunidad
 * @property {number} id
 * @property {"Nueva"|"Guardada"|"Postulado"} estado
 * @property {string} radar_palabras
 * @property {Contrato|null} [contrato]
 * @property {string} [creado_en]
 */

/**
 * KPI global / por territorio.
 * @typedef {Object} ResumenContratos
 * @property {number} total
 * @property {number|string} suma_valor
 * @property {number|string} [promedio_valor]
 */

/**
 * Fila del top de contratistas.
 * @typedef {Object} TopContratista
 * @property {string} contratista_nombre
 * @property {number|string} suma_valor
 */

/**
 * Agregado por departamento para el mapa.
 * @typedef {Object} MapaDepartamento
 * @property {string} departamento
 * @property {number} total
 * @property {number|string} [suma_total]
 * @property {number} [porcentaje_directa]
 */

/**
 * @typedef {Object} MapaDirecta
 * @property {MapaDepartamento[]} mapa
 */

/**
 * @typedef {Object} TopContratistas
 * @property {TopContratista[]} top
 */

/**
 * @typedef {Object} SerieMensualResp
 * @property {SerieMensual[]} serie
 */

/**
 * Punto de la serie mensual.
 * @typedef {Object} SerieMensual
 * @property {string} mes
 * @property {number|string} suma
 */

/**
 * Fila del donut de modalidad (/optimized/por-modalidad/).
 * @typedef {Object} ModalidadContrato
 * @property {string} modalidad
 * @property {number} total
 * @property {number|string} suma_valor
 */

/**
 * @typedef {Object} PorModalidadResp
 * @property {string} filtro
 * @property {ModalidadContrato[]} modalidades
 */

/**
 * Día del heatmap de actividad (/optimized/actividad-diaria/).
 * @typedef {Object} ActividadDiaria
 * @property {string} fecha ISO (YYYY-MM-DD)
 * @property {number} total
 */

/**
 * @typedef {Object} ActividadDiariaResp
 * @property {string} filtro
 * @property {number} dias
 * @property {ActividadDiaria[]} actividad
 */

/**
 * Respuesta de /optimized/resumen/ y /naive/resumen/ (profiler).
 * @typedef {Object} PerfilResumen
 * @property {number} total
 * @property {number} tiempo_bd_ms
 * @property {number} tiempo_python_ms
 */

/**
 * Trabajo de carga masiva.
 * @typedef {Object} TrabajoCarga
 * @property {number} id
 * @property {string} estado
 * @property {number} procesados
 * @property {number} [total]
 * @property {number} [nuevos_registros]
 * @property {string} [mensaje_error]
 * @property {string} [creado_en]
 */

/**
 * Configuración del cargador periódico.
 * @typedef {Object} ConfigActualizacion
 * @property {number} intervalo_horas
 * @property {boolean} activo
 * @property {string|null} ultima_ejecucion
 */

/**
 * @typedef {Object} UltimaActualizacion
 * @property {TrabajoCarga|null} ultimo_trabajo
 * @property {ConfigActualizacion|null} config
 */

/**
 * Usuario de la sesión actual (/auth/me/).
 * @typedef {Object} UsuarioSesion
 * @property {number} id
 * @property {string} nombre_usuario
 * @property {string} correo
 */

/**
 * Resultado de verificarSesion.
 * @typedef {Object} VerificacionSesion
 * @property {boolean} autenticado
 * @property {boolean} definitivo
 * @property {UsuarioSesion} [usuario]
 */

/**
 * Resultado del refresh single-flight.
 * ok=false + definitivo=true → el backend rechazó el refresh (cerrar sesión).
 * ok=false + definitivo=false → red/timeout/5xx (no destruir la sesión).
 * @typedef {Object} ResultadoRefresh
 * @property {boolean} ok
 * @property {boolean} definitivo
 */
