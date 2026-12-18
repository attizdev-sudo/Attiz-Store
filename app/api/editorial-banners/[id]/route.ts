import { NextResponse } from 'next/server';
import { supabase, deleteUnreferencedImages } from '@/lib/db';
import { requireAdminUser } from '@/lib/auth/admin';
import { revalidateStorefrontCatalog } from '@/lib/cache-revalidation';

type Params = Promise<{ id: string }>;

export async function DELETE(request: Request, { params }: { params: Params }) {
  const auth = await requireAdminUser(request);
  if (auth.error) return auth.error;

  const { id } = await params;

  // Fetch editorial banner image URL for cleanup
  const { data: banner } = await supabase
    .from('editorial_banners')
    .select('image_url')
    .eq('id', id)
    .single();

  const imageUrl = banner?.image_url;

  const { error } = await supabase.from('editorial_banners').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  if (imageUrl) {
    await deleteUnreferencedImages([imageUrl]);
  }

  revalidateStorefrontCatalog();
  return NextResponse.json({ success: true });
}
