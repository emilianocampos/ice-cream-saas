/**
 * Configuración de cliente Supabase (pendiente de conectar).
 * IMPORTANTE: SUPABASE_SERVICE_ROLE_KEY solo se lee en el servidor (Route Handlers / Server Actions)
 * y NUNCA debe llevar prefijo NEXT_PUBLIC_ ni enviarse al navegador.
 */
export interface SupabaseEnvConfig {
  url: string;
  anonKey: string;
  serviceRoleKey?: string;
}

export function getSupabasePublicConfig(): Pick<SupabaseEnvConfig, 'url' | 'anonKey'> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error(
      'Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY. Usá DATA_SOURCE=mock o configurá .env.local.',
    );
  }
  return { url, anonKey };
}

export function getSupabaseServerConfig(): SupabaseEnvConfig {
  if (typeof window !== 'undefined') {
    throw new Error('getSupabaseServerConfig solo puede ejecutarse en el servidor.');
  }
  const { url, anonKey } = getSupabasePublicConfig();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    throw new Error('Falta SUPABASE_SERVICE_ROLE_KEY en el entorno del servidor.');
  }
  return { url, anonKey, serviceRoleKey };
}
