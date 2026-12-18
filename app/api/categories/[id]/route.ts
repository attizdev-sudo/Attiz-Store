import { NextResponse } from 'next/server';
import { supabase } from '@/lib/db';
import { requireAdminUser } from '@/lib/auth/admin';
import { revalidateStorefrontCatalog } from '@/lib/cache-revalidation';

type Params = Promise<{ id: string }>;

export async function PUT(request: Request, { params }: { params: Params }) {
  const auth = await requireAdminUser(request);
  if (auth.error) return auth.error;

  const { id } = await params;
  let body: { name?: string; parent_id?: string | null };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
  const { data, error } = await supabase.from('categories').update(body).eq('id', id).select();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  revalidateStorefrontCatalog({ includeProducts: true });
  return NextResponse.json(data);
}

export async function DELETE(request: Request, { params }: { params: Params }) {
  const auth = await requireAdminUser(request);
  if (auth.error) return auth.error;

  const { id } = await params;
  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  revalidateStorefrontCatalog({ includeProducts: true });
  return NextResponse.json({ success: true });
}
