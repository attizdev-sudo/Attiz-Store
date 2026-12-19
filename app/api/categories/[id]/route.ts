import { NextResponse } from 'next/server';
import { supabase, deleteUnreferencedImages } from '@/lib/db';
import { requireAdminUser } from '@/lib/auth/admin';
import { revalidateStorefrontCatalog } from '@/lib/cache-revalidation';

type Params = Promise<{ id: string }>;

export async function PUT(request: Request, { params }: { params: Params }) {
  const auth = await requireAdminUser(request);
  if (auth.error) return auth.error;

  const { id } = await params;
  let body: { name?: string; parent_id?: string | null; sort_order?: number; image_url?: string | null; size_chart_url?: string | null };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  let oldImageUrl: string | null = null;
  let oldSizeChartUrl: string | null = null;
  if ('image_url' in body || 'size_chart_url' in body) {
    const { data: existing } = await supabase
      .from('categories')
      .select('image_url, size_chart_url')
      .eq('id', id)
      .maybeSingle();
    oldImageUrl = existing?.image_url || null;
    oldSizeChartUrl = existing?.size_chart_url || null;
  }

  const { data, error } = await supabase.from('categories').update(body).eq('id', id).select();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const urlsToCleanup: string[] = [];
  if (oldImageUrl && 'image_url' in body && oldImageUrl !== (body.image_url || null)) {
    urlsToCleanup.push(oldImageUrl);
  }
  if (oldSizeChartUrl && 'size_chart_url' in body && oldSizeChartUrl !== (body.size_chart_url || null)) {
    urlsToCleanup.push(oldSizeChartUrl);
  }

  if (urlsToCleanup.length > 0) {
    deleteUnreferencedImages(urlsToCleanup).catch((err) =>
      console.error('Category image cleanup error:', err)
    );
  }

  revalidateStorefrontCatalog({ includeProducts: true });
  return NextResponse.json(data);
}

export async function DELETE(request: Request, { params }: { params: Params }) {
  const auth = await requireAdminUser(request);
  if (auth.error) return auth.error;

  const { id } = await params;
  const { data: existing } = await supabase
    .from('categories')
    .select('image_url, size_chart_url')
    .eq('id', id)
    .maybeSingle();

  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const urlsToCleanup = [existing?.image_url, existing?.size_chart_url].filter(
    (u): u is string => Boolean(u)
  );
  if (urlsToCleanup.length > 0) {
    deleteUnreferencedImages(urlsToCleanup).catch((err) =>
      console.error('Category delete image cleanup error:', err)
    );
  }

  revalidateStorefrontCatalog({ includeProducts: true });
  return NextResponse.json({ success: true });
}
