import { loadEnv, defineConfig } from '@medusajs/framework/utils'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())

const isProd = process.env.NODE_ENV === 'production'
const jwtSecret = process.env.JWT_SECRET
const cookieSecret = process.env.COOKIE_SECRET

if (isProd && (!jwtSecret || !cookieSecret)) {
  throw new Error(
    'SEC-07: JWT_SECRET y COOKIE_SECRET son obligatorios en producción.'
  )
}

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    http: {
      storeCors: process.env.STORE_CORS || 'http://localhost:8005',
      adminCors: process.env.ADMIN_CORS || 'http://localhost:8005',
      authCors: process.env.AUTH_CORS || 'http://localhost:8005',
      jwtSecret: jwtSecret || 'dev-only-jwt-secret-change-me',
      cookieSecret: cookieSecret || 'dev-only-cookie-secret-change-me',
    }
  }
})
