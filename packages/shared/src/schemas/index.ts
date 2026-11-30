import { z } from 'zod'
import { PRICE_CURRENCIES } from '../utils'

export const assetTypeSchema = z.enum(['crypto', 'stock', 'bond', 'currency'])

export const riskProfileTypeSchema = z.enum(['conservative', 'moderate', 'aggressive'])

export const loginInputSchema = z.object({
  email: z.string().email('Ingresá un email válido'),
  password: z.string().min(8, 'La contraseña necesita al menos 8 caracteres'),
})

export const registerInputSchema = loginInputSchema.extend({
  fullName: z
    .string()
    .min(2, 'El nombre necesita al menos 2 caracteres')
    .max(80, 'El nombre no puede superar los 80 caracteres')
    .optional(),
})

/** «Olvidé mi contraseña» (GF-021): solo el email; avisa a los admins. */
export const forgotPasswordInputSchema = z.object({
  email: z.string().trim().email('Ingresá un email válido'),
})

/**
 * Cambio de contraseña propio (Configuración o primer ingreso con una temporal).
 * `confirmPassword` vive solo en el cliente: la API recibe las otras dos.
 */
export const changePasswordInputSchema = z
  .object({
    currentPassword: z.string().min(1, 'Ingresá tu contraseña actual'),
    newPassword: z.string().min(8, 'La contraseña nueva necesita al menos 8 caracteres'),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: 'Las contraseñas no coinciden',
    path: ['confirmPassword'],
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    message: 'Elegí una contraseña distinta de la actual',
    path: ['newPassword'],
  })

// Mismo shape para /auth/refresh y /auth/logout: ambos reciben el refresh token.
export const refreshInputSchema = z.object({
  refreshToken: z.string().min(1),
})

export const createTransactionInputSchema = z.object({
  symbol: z.string().min(1, 'Elegí un activo del catálogo').max(20, 'El símbolo no puede superar los 20 caracteres'),
  type: assetTypeSchema,
  kind: z.enum(['buy', 'sell']).default('buy'),
  quantity: z.number().positive('La cantidad debe ser mayor a 0'),
  // Positivo, no solo "no negativo": una compra a precio 0 deja la posicion sin
  // base de costo y toda la rentabilidad del portafolio pasa a ser el valor de
  // mercado completo, que se lee como una ganancia infinita.
  unitPrice: z.number().positive('El precio unitario debe ser mayor a 0'),
  fee: z.number().nonnegative('La comisión no puede ser negativa').default(0),
  // Moneda en la que están expresados unitPrice y fee. Para crypto/stock/bond en
  // USD queda 'USD'; para divisas es la moneda con la que se pagó (ej. ARS). El
  // costo se normaliza a USD en la API usando el FX de esta moneda.
  priceCurrency: z.enum(PRICE_CURRENCIES, { message: 'Moneda no soportada' }).default('USD'),
  purchasedAt: z.string().datetime({ offset: true, message: 'Elegí una fecha válida' }),
  notes: z.string().max(500, 'Las notas no pueden superar los 500 caracteres').optional(),
})

// Edicion de una transaccion (GF-249, PATCH /transactions/:id). Todos los campos
// son opcionales (edicion parcial); symbol y type NO se editan porque cambiarian
// la identidad del activo (para eso se borra y se crea otra).
export const updateTransactionInputSchema = z.object({
  kind: z.enum(['buy', 'sell']).optional(),
  quantity: z.number().positive('La cantidad debe ser mayor a 0').optional(),
  unitPrice: z.number().positive('El precio unitario debe ser mayor a 0').optional(),
  fee: z.number().nonnegative('La comisión no puede ser negativa').optional(),
  priceCurrency: z.enum(PRICE_CURRENCIES, { message: 'Moneda no soportada' }).optional(),
  purchasedAt: z.string().datetime({ offset: true, message: 'Elegí una fecha válida' }).optional(),
  notes: z.string().max(500, 'Las notas no pueden superar los 500 caracteres').nullable().optional(),
})

export const quizAnswerInputSchema = z.object({
  questionId: z.string().uuid(),
  optionId: z.string().uuid(),
})

export const submitQuizInputSchema = z.object({
  answers: z.array(quizAnswerInputSchema).min(1),
})

// ---- Admin / Contenidos (F4) ----

export const suspensionDurationSchema = z.enum(['24h', '7d', '30d', 'custom', 'forever'])

/**
 * Suspensión de una cuenta. `reason` obligatorio (min 5). `until` (ISO) es
 * obligatorio sólo cuando `duration === 'custom'`.
 */
export const suspendUserInputSchema = z
  .object({
    duration: suspensionDurationSchema,
    until: z.string().datetime({ offset: true }).optional(),
    reason: z.string().trim().min(5, 'El motivo es obligatorio (mínimo 5 caracteres).').max(500),
    notifyEmail: z.boolean().optional(),
  })
  .refine((v) => v.duration !== 'custom' || !!v.until, {
    message: 'Indicá la fecha de reactivación.',
    path: ['until'],
  })

export const updateProfileInputSchema = z.object({
  fullName: z.string().trim().min(2, 'Mínimo 2 caracteres.').max(40, 'Máximo 40 caracteres.'),
})

export const userRoleSchema = z.enum(['user', 'admin'])

/**
 * Alta de usuario desde el panel de admin. `email` y `password` obligatorios;
 * `role` por defecto 'user'. El nombre es opcional.
 */
export const createUserInputSchema = z.object({
  email: z.string().trim().email('Email inválido.'),
  password: z.string().min(8, 'Mínimo 8 caracteres.'),
  fullName: z.string().trim().min(2, 'Mínimo 2 caracteres.').max(80).optional(),
  role: userRoleSchema.optional(),
})

/**
 * Edición de un usuario desde admin (parcial). Cualquier subconjunto de campos.
 * `password`, cuando viene, resetea la contraseña (mín. 8). El backend impide
 * que un admin se cambie su propio rol (evita quedarse sin acceso).
 */
export const updateUserInputSchema = z
  .object({
    email: z.string().trim().email('Email inválido.').optional(),
    fullName: z.string().trim().min(2, 'Mínimo 2 caracteres.').max(80).optional(),
    role: userRoleSchema.optional(),
    password: z.string().min(8, 'Mínimo 8 caracteres.').optional(),
    notifyUser: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).some((k) => k !== 'notifyUser' && v[k as keyof typeof v] !== undefined), {
    message: 'No hay cambios para aplicar.',
  })

export const createSectionInputSchema = z.object({
  name: z.string().trim().min(2).max(60),
  icon: z.string().trim().max(40).optional(),
  color: z.string().trim().max(20).optional(),
})

export const contentTypeSchema = z.enum(['doc', 'video', 'image', 'link'])

/**
 * Alta de contenido (campos de texto; el archivo se maneja aparte como
 * multipart). Para `type === 'link'` se exige `externalUrl`.
 */
export const createContentItemInputSchema = z
  .object({
    type: contentTypeSchema,
    title: z.string().trim().min(2).max(200),
    sectionId: z.string().uuid(),
    description: z.string().trim().max(2000).optional(),
    externalUrl: z.string().trim().url().optional(),
    publish: z.boolean().optional(),
    notifyUsers: z.boolean().optional(),
  })
  .refine((v) => v.type !== 'link' || !!v.externalUrl, {
    message: 'Indicá la URL del enlace.',
    path: ['externalUrl'],
  })

// ---- Chatbot RAG — base de conocimiento (F2) ----

export const kbArticleStatusSchema = z.enum(['draft', 'published'])

/** Slug de URL: minúsculas, números y guiones. Se autogenera del título si no viene. */
const kbSlugSchema = z
  .string()
  .trim()
  .min(3, 'Mínimo 3 caracteres.')
  .max(220)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Sólo minúsculas, números y guiones.')

/**
 * Alta de un artículo de la KB. `slug` es opcional (se deriva del título).
 * `publish: true` lo publica de una; si no, nace como borrador.
 */
export const createKbArticleInputSchema = z.object({
  title: z.string().trim().min(3, 'Mínimo 3 caracteres.').max(200),
  slug: kbSlugSchema.optional(),
  body: z.string().trim().min(20, 'El artículo necesita al menos 20 caracteres.'),
  publish: z.boolean().optional(),
})

/**
 * Edición parcial. El estado NO se cambia acá: publicar/despublicar tienen sus
 * propios endpoints (disparan la reindexación en F3).
 */
export const updateKbArticleInputSchema = z
  .object({
    title: z.string().trim().min(3, 'Mínimo 3 caracteres.').max(200).optional(),
    slug: kbSlugSchema.optional(),
    body: z.string().trim().min(20, 'El artículo necesita al menos 20 caracteres.').optional(),
  })
  .refine((v) => Object.values(v).some((field) => field !== undefined), {
    message: 'No hay cambios para aplicar.',
  })

// ---- Chatbot RAG — conversación (F4) ----

/**
 * Pregunta al asistente. `conversationId` continúa un hilo existente; sin él se
 * crea uno nuevo.
 */
export const sendChatMessageInputSchema = z.object({
  message: z
    .string()
    .trim()
    .min(2, 'Escribí tu consulta.')
    .max(1000, 'La consulta no puede superar los 1000 caracteres.'),
  conversationId: z.string().uuid().optional(),
})

/** Voto sobre una respuesta del asistente. */
export const chatFeedbackInputSchema = z.object({
  messageId: z.string().uuid(),
  vote: z.union([z.literal(1), z.literal(-1)]),
  comment: z.string().trim().max(500).optional(),
})

export type LoginInput = z.infer<typeof loginInputSchema>
export type RegisterInput = z.infer<typeof registerInputSchema>
export type RefreshInput = z.infer<typeof refreshInputSchema>
export type CreateTransactionInput = z.infer<typeof createTransactionInputSchema>
export type UpdateTransactionInput = z.infer<typeof updateTransactionInputSchema>
export type SubmitQuizInput = z.infer<typeof submitQuizInputSchema>
export type SuspendUserInput = z.infer<typeof suspendUserInputSchema>
export type UpdateProfileInput = z.infer<typeof updateProfileInputSchema>
export type CreateUserInput = z.infer<typeof createUserInputSchema>
export type UpdateUserInput = z.infer<typeof updateUserInputSchema>
export type CreateSectionInput = z.infer<typeof createSectionInputSchema>
export type CreateContentItemInput = z.infer<typeof createContentItemInputSchema>
export type CreateKbArticleInput = z.infer<typeof createKbArticleInputSchema>
export type UpdateKbArticleInput = z.infer<typeof updateKbArticleInputSchema>
export type SendChatMessageInput = z.infer<typeof sendChatMessageInputSchema>
export type ChatFeedbackInput = z.infer<typeof chatFeedbackInputSchema>
