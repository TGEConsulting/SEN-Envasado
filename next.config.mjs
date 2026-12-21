/** @type {import('next').NextConfig} */
const nextConfig = {
  // La creación de cada cuenta de prueba lee db/schema.sql y db/tenant.sql en tiempo de ejecución.
  outputFileTracingIncludes: {
    "/api/prueba/verificar": ["./db/schema.sql", "./db/tenant.sql"],
  },
};
export default nextConfig;
