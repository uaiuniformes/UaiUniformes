import { getSupabaseClient } from './client';

export const ERP_MEDIA_BUCKET = 'erp-media';
export const SITE_ARTES_BUCKET = 'orcamento-artes';

const SIGNED_URL_EXPIRY_SECONDS = 60 * 60; // 1 hora

function dataUrlToBlob(dataUrl: string): { blob: Blob; ext: string } {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  let ext = 'bin';
  if (mime.includes('jpeg') || mime.includes('jpg')) ext = 'jpg';
  else if (mime.includes('png')) ext = 'png';
  else if (mime.includes('webp')) ext = 'webp';
  else if (mime.includes('gif')) ext = 'gif';
  else if (mime.includes('pdf')) ext = 'pdf';
  else if (mime.includes('svg')) ext = 'svg';
  return { blob: new Blob([bytes], { type: mime }), ext };
}

function sanitizeFileName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 80);
}

/**
 * Faz upload de um data URL (base64) para o bucket privado `erp-media`
 * e retorna o caminho interno no formato `erp-media:<path>` (ou a URL original se falhar).
 */
export async function uploadDataUrlToErpMedia(
  dataUrl: string,
  folder: string,
  originalName?: string
): Promise<string> {
  if (!dataUrl || !dataUrl.startsWith('data:')) return dataUrl;
  const supabase = getSupabaseClient();
  if (!supabase) return dataUrl;

  try {
    const { blob, ext } = dataUrlToBlob(dataUrl);
    const safeName = originalName ? sanitizeFileName(originalName) : `file.${ext}`;
    const uniquePath = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;

    const { error } = await supabase.storage
      .from(ERP_MEDIA_BUCKET)
      .upload(uniquePath, blob, {
        contentType: blob.type,
        upsert: false,
      });

    if (error) {
      console.warn('[Supabase Storage] Falha no upload, mantendo local:', error.message);
      return dataUrl;
    }

    return `supabase://${ERP_MEDIA_BUCKET}/${uniquePath}`;
  } catch (err) {
    console.warn('[Supabase Storage] Erro ao enviar arquivo:', err);
    return dataUrl;
  }
}

/**
 * Resolve uma referência `supabase://<bucket>/<path>` para uma Signed URL temporária.
 * Se já for URL http(s) ou data:, retorna como está.
 */
export async function resolveMediaUrl(value?: string | null): Promise<string | null> {
  if (!value) return null;
  if (!value.startsWith('supabase://')) return value;

  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const withoutScheme = value.replace('supabase://', '');
  const slashIndex = withoutScheme.indexOf('/');
  if (slashIndex === -1) return null;

  const bucket = withoutScheme.slice(0, slashIndex);
  const path = withoutScheme.slice(slashIndex + 1);

  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, SIGNED_URL_EXPIRY_SECONDS);

  if (error || !data?.signedUrl) {
    console.warn('[Supabase Storage] Não foi possível gerar signed URL:', error?.message);
    return null;
  }
  return data.signedUrl;
}

/**
 * Gera URL assinada para download/visualização de artes do bucket `orcamento-artes` (site).
 */
export async function getSiteArteSignedUrl(
  path: string,
  expiresIn = SIGNED_URL_EXPIRY_SECONDS
): Promise<string | null> {
  const supabase = getSupabaseClient();
  if (!supabase || !path) return null;

  const { data, error } = await supabase.storage
    .from(SITE_ARTES_BUCKET)
    .createSignedUrl(path, expiresIn);

  if (error || !data?.signedUrl) {
    console.warn('[Supabase Storage] Erro ao obter arte do site:', error?.message);
    return null;
  }
  return data.signedUrl;
}

/**
 * Copia uma arte do bucket `orcamento-artes` do site para o bucket `erp-media` do pedido.
 */
export async function copySiteArteToErpMedia(
  sitePath: string,
  orderId: string,
  fileName?: string | null
): Promise<string | null> {
  const supabase = getSupabaseClient();
  if (!supabase || !sitePath) return null;

  try {
    const { data: blob, error: dlError } = await supabase.storage
      .from(SITE_ARTES_BUCKET)
      .download(sitePath);
    if (dlError || !blob) return null;

    const safeName = sanitizeFileName(fileName || sitePath.split('/').pop() || 'arte');
    const destPath = `orders/${orderId}/${Date.now()}-${safeName}`;

    const { error: upError } = await supabase.storage
      .from(ERP_MEDIA_BUCKET)
      .upload(destPath, blob, {
        contentType: blob.type || 'application/octet-stream',
        upsert: false,
      });

    if (upError) {
      // Fallback: mantém referência direta ao bucket do site
      return `supabase://${SITE_ARTES_BUCKET}/${sitePath}`;
    }

    return `supabase://${ERP_MEDIA_BUCKET}/${destPath}`;
  } catch {
    return `supabase://${SITE_ARTES_BUCKET}/${sitePath}`;
  }
}

export function isSupabaseMediaRef(value?: string | null): boolean {
  return Boolean(value && value.startsWith('supabase://'));
}

