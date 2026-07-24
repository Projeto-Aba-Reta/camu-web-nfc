import { NextResponse, type NextRequest } from 'next/server';

import { getCurrentUserContext } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { tagUrlsAsCsv } from '@/lib/tags';

/**
 * Exportação das URLs de um lote, prontas para gravação nas tags físicas
 * (task 3.4). CSV porque é o que o processo de gravação consome.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const context = await getCurrentUserContext();
  if (!context?.isPlatformAdmin) {
    return new NextResponse('Não autorizado', { status: 403 });
  }

  const { id } = await params;
  const batchId = request.nextUrl.searchParams.get('batch');

  const supabase = await createClient();

  const { data: tenant } = await supabase
    .from('camu_nfc_tenants')
    .select('slug')
    .eq('id', id)
    .maybeSingle();

  if (!tenant) return new NextResponse('Cliente não encontrado', { status: 404 });

  let query = supabase
    .from('camu_nfc_tags')
    .select('code')
    .eq('tenant_id', id)
    .order('created_at', { ascending: true });

  if (batchId) query = query.eq('batch_id', batchId);

  const { data: tags, error } = await query;
  if (error) return new NextResponse(error.message, { status: 500 });

  const filename = `tags-${tenant.slug}${batchId ? `-${batchId.slice(0, 8)}` : ''}.csv`;

  return new NextResponse(tagUrlsAsCsv(tenant.slug, tags ?? []), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}
