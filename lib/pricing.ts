import { supabase } from '@/lib/db';

export interface PricedCartItemInput {
  id: string;
  product_id?: string;
  variant_id?: string | null;
  title?: string;
  quantity: number;
  selectedSize?: string;
  size?: string;
  color?: string;
  image?: string;
}

export interface ServerOrderItemData {
  order_id: string;
  product_id: string;
  variant_id: string | null;
  sku: string | null;
  product_title: string;
  color: string | null;
  size: string | null;
  quantity: number;
  original_price: number;
  discount_percentage: number;
  discount: number;
  taxable_amount: number;
  gst_rate: number;
  gst_amount: number;
  unit_price: number;
  subtotal: number;
  image_url: string | null;
}

export interface ServerCartPricingResult {
  items: ServerOrderItemData[];
  subtotal: number;
  discount: number;
  tax: number;
  shippingCharge: number;
  totalPrice: number;
}

/**
 * Computes authoritative item prices, GST, discounts, and order totals
 * strictly from the `products` and `product_variants` tables in Supabase.
 * Ignores any client-submitted price or total fields.
 */
export async function calculateServerCartPricing(
  rawCartItems: PricedCartItemInput[]
): Promise<{ data?: ServerCartPricingResult; error?: string }> {
  if (!Array.isArray(rawCartItems) || rawCartItems.length === 0) {
    return { error: 'Cart items are required.' };
  }

  if (rawCartItems.length > 50) {
    return { error: 'Too many line items in a single order.' };
  }

  const variantIds = Array.from(
    new Set(rawCartItems.map((ci) => ci.variant_id).filter((v): v is string => Boolean(v)))
  );

  const productIds = Array.from(
    new Set(
      rawCartItems
        .map((ci) => ci.product_id || (ci.id?.includes('-') ? ci.id.split('-')[0] : ci.id))
        .filter((p): p is string => Boolean(p))
    )
  );

  const variantMap: Record<string, any> = {};
  const variantsByProduct: Record<string, any[]> = {};
  const productTitleMap: Record<string, string> = {};
  const productActiveMap: Record<string, boolean> = {};

  if (variantIds.length > 0) {
    const { data: vData, error: vErr } = await supabase
      .from('product_variants')
      .select('id, product_id, sku, gst_rate, discount, price, stock, color, size, is_active')
      .in('id', variantIds);

    if (vErr) {
      return { error: 'Failed to verify product variant pricing.' };
    }

    (vData || []).forEach((v: any) => {
      variantMap[v.id] = v;
      if (!variantsByProduct[v.product_id]) variantsByProduct[v.product_id] = [];
      variantsByProduct[v.product_id].push(v);
    });
  }

  // Load fallback variants & product titles for items without a direct variant match
  if (productIds.length > 0) {
    const [{ data: prodRows }, { data: prodVariants }] = await Promise.all([
      supabase.from('products').select('id, title, is_active').in('id', productIds),
      supabase
        .from('product_variants')
        .select('id, product_id, sku, gst_rate, discount, price, stock, color, size, is_active')
        .in('product_id', productIds),
    ]);

    (prodRows || []).forEach((p: any) => {
      productTitleMap[p.id] = p.title;
      productActiveMap[p.id] = p.is_active !== false;
    });

    (prodVariants || []).forEach((v: any) => {
      if (!variantMap[v.id]) variantMap[v.id] = v;
      if (!variantsByProduct[v.product_id]) variantsByProduct[v.product_id] = [];
      if (!variantsByProduct[v.product_id].some((existing) => existing.id === v.id)) {
        variantsByProduct[v.product_id].push(v);
      }
    });
  }

  let totalSellingSubtotal = 0;
  let totalDiscount = 0;
  let totalTax = 0;
  const items: ServerOrderItemData[] = [];

  for (const item of rawCartItems) {
    const qty = Number(item.quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
      return { error: `Invalid quantity for "${item.title || 'item'}". Must be between 1 and 50.` };
    }

    const cleanProdId = item.product_id || (item.id?.includes('-') ? item.id.split('-')[0] : item.id);
    let variant = item.variant_id ? variantMap[item.variant_id] : null;

    if (!variant && cleanProdId && variantsByProduct[cleanProdId]?.length) {
      const targetColor = (item.color || '').trim().toLowerCase();
      const targetSize = (item.selectedSize || item.size || '').trim().toLowerCase();
      variant =
        variantsByProduct[cleanProdId].find(
          (v) =>
            (!targetColor || String(v.color || '').toLowerCase() === targetColor) &&
            (!targetSize || String(v.size || '').toLowerCase() === targetSize)
        ) || variantsByProduct[cleanProdId][0];
    }

    if (!variant || variant.price === null || variant.price === undefined) {
      return { error: `Product variant not found for "${item.title || item.id}".` };
    }

    if (variant.is_active === false || productActiveMap[variant.product_id] === false) {
      return { error: `"${productTitleMap[variant.product_id] || item.title || 'Product'}" is no longer available.` };
    }

    if (variant.stock !== null && variant.stock !== undefined && Number(variant.stock) < qty) {
      return {
        error: `Insufficient stock for "${productTitleMap[variant.product_id] || item.title || 'Product'}". Available: ${variant.stock}.`,
      };
    }

    const baseMrp = Math.max(0, Number(variant.price || 0));
    const discountPct = Math.max(0, Math.min(100, Number(variant.discount || 0)));
    const gstRate =
      variant.gst_rate !== null && variant.gst_rate !== undefined
        ? Math.max(0, Number(variant.gst_rate))
        : baseMrp > 2500
          ? 18
          : 5;

    // Authoritative selling price matching storefront ProductDetails / ProductGrid formula
    const taxableFloat = Math.max(0, baseMrp * (1 - discountPct / 100));
    const finalSellingPrice = Math.round(taxableFloat * (1 + gstRate / 100));

    if (finalSellingPrice <= 0) {
      return { error: `Invalid server price for "${productTitleMap[variant.product_id] || item.title || 'Product'}".` };
    }

    const taxablePrice = gstRate > 0 ? Math.round(finalSellingPrice / (1 + gstRate / 100)) : finalSellingPrice;
    const itemDiscountPerUnit = discountPct > 0 ? Math.round(baseMrp * (discountPct / 100)) : 0;
    const itemTaxPerUnit = Math.max(0, finalSellingPrice - taxablePrice);
    const itemSubtotal = finalSellingPrice * qty;

    totalSellingSubtotal += itemSubtotal;
    totalDiscount += itemDiscountPerUnit * qty;
    totalTax += itemTaxPerUnit * qty;

    items.push({
      order_id: '',
      product_id: variant.product_id || cleanProdId,
      variant_id: variant.id,
      sku: variant.sku || null,
      product_title: productTitleMap[variant.product_id] || item.title || 'Product',
      color: item.color || variant.color || null,
      size: item.selectedSize || item.size || variant.size || null,
      quantity: qty,
      original_price: baseMrp,
      discount_percentage: discountPct,
      discount: itemDiscountPerUnit,
      taxable_amount: taxablePrice,
      gst_rate: gstRate,
      gst_amount: itemTaxPerUnit,
      unit_price: finalSellingPrice,
      subtotal: itemSubtotal,
      image_url: item.image || null,
    });
  }

  const shippingCharge = 0;
  const totalPrice = totalSellingSubtotal + shippingCharge;

  return {
    data: {
      items,
      subtotal: totalSellingSubtotal,
      discount: totalDiscount,
      tax: totalTax,
      shippingCharge,
      totalPrice,
    },
  };
}
