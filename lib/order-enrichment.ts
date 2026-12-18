import { supabase } from '@/lib/db';

const DEFAULT_PRODUCT_IMAGE =
  'https://images.unsplash.com/photo-1586790170083-2f9ceadc732d?w=600';

function needsImageFallback(img?: string | null): boolean {
  return !img || img === '/placeholder.png' || img === DEFAULT_PRODUCT_IMAGE;
}

/**
 * Normalizes order items, shipping address string, and paid amount for API responses.
 * Only queries the products table for items missing a persisted thumbnail or title.
 */
export async function enrichOrdersForResponse(orders: any[]): Promise<any[]> {
  if (!Array.isArray(orders) || orders.length === 0) return [];

  const productIds = new Set<string>();

  for (const order of orders) {
    const hasItemsArray = Array.isArray(order.items) && order.items.length > 0;
    if (hasItemsArray) {
      for (const item of order.items) {
        if (needsImageFallback(item.image)) {
          if (item.product_id) productIds.add(item.product_id);
          if (item.id) productIds.add(item.id);
        }
      }
    } else if (Array.isArray(order.order_items)) {
      for (const oi of order.order_items) {
        if ((needsImageFallback(oi.image_url) || !oi.product_title) && oi.product_id) {
          productIds.add(oi.product_id);
        }
      }
    }
  }

  const productsMap: Record<string, any> = {};
  const variantsMap: Record<string, any> = {};

  if (productIds.size > 0 && supabase) {
    try {
      const { data: products } = await supabase
        .from('products')
        .select('id, image, title, product_variants(id, color, size, product_variant_images(image_url))')
        .in('id', Array.from(productIds));

      if (products) {
        for (const p of products) {
          productsMap[p.id] = p;
          if (p.product_variants) {
            for (const v of p.product_variants) {
              variantsMap[v.id] = { ...v, parentProduct: p };
            }
          }
        }
      }
    } catch (err) {
      console.warn('Could not fetch products for order image mapping:', err);
    }
  }

  const resolvePrimaryImage = (
    productId?: string,
    variantId?: string,
    colorName?: string,
    existingImg?: string
  ) => {
    if (!needsImageFallback(existingImg)) {
      return existingImg as string;
    }
    if (variantId && variantsMap[variantId]) {
      const vImg = variantsMap[variantId].product_variant_images?.[0]?.image_url;
      if (vImg) return vImg;
    }
    if (productId && productsMap[productId]) {
      const prod = productsMap[productId];
      if (colorName && prod.product_variants) {
        const colorVariant = prod.product_variants.find(
          (v: any) => v.color && v.color.toLowerCase() === colorName.toLowerCase()
        );
        if (colorVariant?.product_variant_images?.[0]?.image_url) {
          return colorVariant.product_variant_images[0].image_url;
        }
      }
      if (prod.image && prod.image !== DEFAULT_PRODUCT_IMAGE) {
        return prod.image;
      }
      if (prod.product_variants) {
        for (const v of prod.product_variants) {
          if (v.product_variant_images?.[0]?.image_url) {
            return v.product_variant_images[0].image_url;
          }
        }
      }
    }
    return existingImg || DEFAULT_PRODUCT_IMAGE;
  };

  return orders.map((order: any) => {
    let items = order.items;

    if ((!items || !Array.isArray(items) || items.length === 0) && Array.isArray(order.order_items) && order.order_items.length > 0) {
      items = order.order_items.map((oi: any) => {
        const matchingProd = oi.product_id ? productsMap[oi.product_id] : null;
        const matchingVariant = oi.variant_id ? variantsMap[oi.variant_id] : null;
        const colorVal = oi.color || matchingVariant?.color || '';
        const realImg = resolvePrimaryImage(oi.product_id, oi.variant_id, colorVal, oi.image_url);

        const finalUnitPrice = Number(oi.unit_price ?? oi.price ?? 0);
        const originalUnitPrice = Number(oi.original_price ?? oi.mrp ?? finalUnitPrice ?? 0);
        const itemDiscount = Number(oi.discount ?? Math.max(0, originalUnitPrice - finalUnitPrice) ?? 0);

        return {
          id: oi.id,
          product_id: oi.product_id,
          variant_id: oi.variant_id || matchingVariant?.id || null,
          title: oi.product_title || matchingProd?.title || 'Ordered Product',
          price: finalUnitPrice,
          unit_price: finalUnitPrice,
          original_price: originalUnitPrice,
          mrp: originalUnitPrice,
          discount: itemDiscount,
          quantity: oi.quantity || 1,
          selectedSize: oi.size,
          color: colorVal,
          image: realImg,
        };
      });
    } else if (Array.isArray(items)) {
      items = items.map((item: any) => {
        const pId = item.product_id || item.id;
        const vId = item.variant_id;
        const colorVal = item.color || item.selectedColor || '';
        const finalUnitPrice = Number(item.unit_price ?? item.price ?? 0);
        const originalUnitPrice = Number(item.original_price ?? item.mrp ?? finalUnitPrice ?? 0);
        const itemDiscount = Number(item.discount ?? Math.max(0, originalUnitPrice - finalUnitPrice) ?? 0);

        return {
          ...item,
          image: resolvePrimaryImage(pId, vId, colorVal, item.image),
          color: item.color || colorVal,
          variant_id: item.variant_id || vId,
          unit_price: finalUnitPrice,
          price: finalUnitPrice,
          original_price: originalUnitPrice,
          mrp: originalUnitPrice,
          discount: itemDiscount,
        };
      });
    }

    const formattedAddress = order.shipping_address1
      ? `${order.shipping_address1}${order.shipping_address2 ? `, ${order.shipping_address2}` : ''}, ${order.shipping_city}, ${order.shipping_state} ${order.shipping_postal_code}`
      : order.shipping_address || 'Address provided at checkout';

    const paidAmount = Array.isArray(order.payments) && order.payments.length > 0
      ? order.payments.reduce((sum: number, p: any) => {
          const st = String(p.status || '').toLowerCase();
          if (!st || st === 'paid' || st === 'success' || st === 'captured') {
            return sum + Number(p.amount || 0);
          }
          return sum;
        }, 0)
      : (String(order.payment_status || '').toLowerCase() === 'paid' ? Number(order.total_price || 0) : 0);

    return {
      ...order,
      items: items && items.length > 0 ? items : [],
      shipping_address: formattedAddress,
      paid_amount: paidAmount,
      amount_paid: paidAmount,
    };
  });
}
