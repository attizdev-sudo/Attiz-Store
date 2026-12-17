'use client';

import React, { useEffect, useState } from 'react';
import {
  Upload, Star, Trash2, ArrowLeft, ArrowRight, X, Check, Eye, Globe, Sparkles
} from 'lucide-react';
import Image from 'next/image';
import { useStore } from '@/context/StoreContext';
import { SafeImage } from '@/app/components/SafeImage';
import { uploadImage, deleteImage, deleteImages } from '@/lib/db';
import { slugify } from '@/lib/slug';
import type { Product } from '@/lib/types';
import ProductPreviewCard from './ProductPreviewCard';

const STANDARD_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];

interface ProductFormProps {
  isOpen: boolean;
  onClose: () => void;
  editingProduct: any | null;
  setErrorMsg: (msg: string) => void;
  setSuccessMsg: (msg: string) => void;
}

const computeDefaultGstRate = (priceVal: number | string): number => {
  const p = Number(priceVal) || 0;
  return p > 2500 ? 18 : 5;
};

const computeStep5PriceBreakdown = (
  mrpInput: number | string,
  discInput: number | string,
  gstRateInput?: number | string
) => {
  const mrp = Math.max(0, Number(mrpInput) || 0);
  const discPercent = Math.max(0, Math.min(100, Number(discInput) || 0));
  const discAmount = (mrp * discPercent) / 100;
  const taxablePrice = Math.max(0, mrp - discAmount);

  const autoGst = taxablePrice > 2500 ? 18 : 5;
  const effectiveGst =
    gstRateInput !== undefined && gstRateInput !== ''
      ? Number(gstRateInput)
      : autoGst;

  const gstAmount = (taxablePrice * effectiveGst) / 100;
  const finalCustomerPrice = Number((taxablePrice + gstAmount).toFixed(2));
  const mrpInclusiveGst = Number((mrp * (1 + effectiveGst / 100)).toFixed(2));

  const effectiveDiscountPercent =
    mrpInclusiveGst > 0 && mrpInclusiveGst > finalCustomerPrice
      ? Math.round(((mrpInclusiveGst - finalCustomerPrice) / mrpInclusiveGst) * 100)
      : 0;

  return {
    mrp,
    discPercent,
    discAmount,
    taxablePrice,
    effectiveGst,
    gstAmount,
    cgstAmount: gstAmount / 2,
    sgstAmount: gstAmount / 2,
    finalCustomerPrice,
    mrpInclusiveGst,
    effectiveDiscountPercent,
  };
};

export default function ProductForm({
  isOpen,
  onClose,
  editingProduct,
  setErrorMsg,
  setSuccessMsg,
}: ProductFormProps) {
  const { categories, addProduct, editProduct } = useStore();

  const [step, setStep] = useState(1);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);

  // 1. Product fields
  const [productData, setProductData] = useState({
    title: '',
    slug: '',
    seo_title: '',
    seo_description: '',
    description: '',
    specifications: '',
    wash_care: '',
    size_chart: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=800',
    split_variants: false,
    is_couple_product: false,
  });
  const [slugTouched, setSlugTouched] = useState(false);

  // 2. Active sizes & colors list
  const [colors, setColors] = useState<string[]>(['Black', 'Dark Wine', 'Teal']);
  const [sizes, setSizes] = useState<string[]>(['S', 'M', 'L', 'XL', 'XXL']);

  // 3. Media Pool: Renders the central gallery pool (like Shopify)
  const [mediaPool, setMediaPool] = useState<string[]>([]);
  const [mediaPoolUploading, setMediaPoolUploading] = useState(false);
  const [sizeChartUploading, setSizeChartUploading] = useState(false);
  const [sessionUploadedUrls, setSessionUploadedUrls] = useState<string[]>([]);

  // 4. Color-specific assignments mapping: Record<colorName, array of mediaPool urls>
  const [colorImages, setColorImages] = useState<Record<string, string[]>>({});
  const [activeAssignColor, setActiveAssignColor] = useState<string | null>(null);

  // 5. Variant defaults for quick initialization
  const [defaultPrice, setDefaultPrice] = useState('799');
  const [defaultGstRate, setDefaultGstRate] = useState('5');
  const [defaultDiscount, setDefaultDiscount] = useState('0');
  const [defaultStock, setDefaultStock] = useState('100');

  // 6. Variant matrix: Record<`${color}-${size}`, { price, discount, stock, sku, gst_rate }>
  const [variantInputs, setVariantInputs] = useState<Record<string, { price: string; discount: string; stock: string; sku: string; gst_rate: string }>>({});

  // Local UI temporary inputs
  const [customSize, setCustomSize] = useState('');
  const [colorInput, setColorInput] = useState('');

  // Submission loaders and status message tracking
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState('');

  // Sync state when entering edit mode
  useEffect(() => {
    if (editingProduct) {
      setProductData({
        title: editingProduct.title || '',
        slug: editingProduct.slug || '',
        seo_title: editingProduct.seo_title || '',
        seo_description: editingProduct.seo_description || '',
        description: editingProduct.description || '',
        specifications: editingProduct.specifications || '',
        wash_care: editingProduct.wash_care || '',
        size_chart: editingProduct.size_chart || 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=800',
        split_variants: editingProduct.split_variants || false,
        is_couple_product: editingProduct.is_couple_product || false,
      });
      setSlugTouched(Boolean(editingProduct.slug));

      const variants = editingProduct.product_variants || [];
      const firstVar = variants[0];
      const pVal = firstVar?.price !== undefined ? String(firstVar.price) : String(editingProduct.price || 799);
      const dVal = firstVar?.discount !== undefined ? String(firstVar.discount ?? 0) : String(editingProduct.discount || 0);
      const sVal = firstVar?.stock !== undefined ? String(firstVar.stock) : '100';
      const gVal = firstVar?.gst_rate !== undefined && firstVar?.gst_rate !== null 
        ? String(firstVar.gst_rate) 
        : String(computeDefaultGstRate(pVal));

      setDefaultPrice(pVal);
      setDefaultDiscount(dVal);
      setDefaultStock(sVal);
      setDefaultGstRate(gVal);

      const colorsList = Array.from(new Set(variants.map((v: any) => v.color))) as string[];
      const sizesList = Array.from(new Set(variants.map((v: any) => v.size))) as string[];

      setColors(colorsList.length > 0 ? colorsList : ['Black', 'Dark Wine', 'Teal']);
      setSizes(sizesList.length > 0 ? sizesList : ['S', 'M', 'L', 'XL', 'XXL']);

      const inputs: Record<string, any> = {};
      const imgMap: Record<string, string[]> = {};
      const poolUrls: string[] = [];

      variants.forEach((v: any) => {
        const key = `${v.color}-${v.size}`;
        const p = Number(v.price) || 0;
        const autoGst = computeDefaultGstRate(p);
        inputs[key] = {
          price: String(v.price),
          discount: String(v.discount ?? 0),
          stock: String(v.stock),
          sku: v.sku || '',
          gst_rate: v.gst_rate !== undefined && v.gst_rate !== null ? String(v.gst_rate) : String(autoGst),
        };

        if (v.product_variant_images) {
          if (!imgMap[v.color]) imgMap[v.color] = [];
          v.product_variant_images.forEach((img: any) => {
            if (!imgMap[v.color].includes(img.image_url)) {
              imgMap[v.color].push(img.image_url);
            }
            if (!poolUrls.includes(img.image_url)) {
              poolUrls.push(img.image_url);
            }
          });
        }
      });

      setVariantInputs(inputs);
      setColorImages(imgMap);
      setMediaPool(poolUrls);

      const initialCatIds = editingProduct.category_ids || (editingProduct.category_id ? [editingProduct.category_id] : []);
      setSelectedCategoryIds(initialCatIds);
    } else {
      setProductData({
        title: '',
        slug: '',
        seo_title: '',
        seo_description: '',
        description: '',
        specifications: '',
        wash_care: '',
        size_chart: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=800',
        split_variants: false,
        is_couple_product: false,
      });
      setSlugTouched(false);
      setDefaultPrice('799');
      setDefaultDiscount('0');
      setDefaultStock('100');
      setDefaultGstRate(String(computeDefaultGstRate(799)));
      setColors(['Black', 'Dark Wine', 'Teal']);
      setSizes(['S', 'M', 'L', 'XL', 'XXL']);
      setMediaPool([]);
      setVariantInputs({});
      setColorImages({});
      setSelectedCategoryIds([]);
    }
    setStep(1);
    setCustomSize('');
    setColorInput('');
    setSessionUploadedUrls([]);
  }, [editingProduct, categories, isOpen]);

  // Sync variations matrix when colors or sizes change
  useEffect(() => {
    setVariantInputs((prev) => {
      const next: Record<string, any> = {};
      colors.forEach((color) => {
        sizes.forEach((size) => {
          const key = `${color}-${size}`;
          if (prev[key]) {
            next[key] = prev[key];
          } else {
            const autoGst = defaultGstRate || String(computeDefaultGstRate(defaultPrice));
            next[key] = {
              price: defaultPrice,
              discount: defaultDiscount,
              stock: defaultStock,
              sku: '',
              gst_rate: autoGst,
            };
          }
        });
      });
      return next;
    });
  }, [colors, sizes]);

  // Cleanup newly uploaded images that weren't saved when the form is closed/cancelled
  useEffect(() => {
    if (!isOpen) {
      if (sessionUploadedUrls.length > 0) {
        const urlsToDelete = [...sessionUploadedUrls];
        setSessionUploadedUrls([]);
        
        const performCleanup = async () => {
          try {
            await deleteImages('product-images', urlsToDelete);
          } catch (err) {
            console.error('Error cleaning up unsaved images:', err);
          }
        };
        performCleanup();
      }
    }
  }, [isOpen, sessionUploadedUrls]);

  if (!isOpen) return null;

  // Step Validator
  const isStepValid = (stepNumber: number) => {
    if (stepNumber === 1) {
      return (
        productData.title.trim().length > 0 &&
        selectedCategoryIds.length > 0
      );
    }
    if (stepNumber === 2) {
      // Media Pool: Must have at least 1 image uploaded in pool
      return mediaPool.length > 0 && !mediaPoolUploading && !sizeChartUploading;
    }
    if (stepNumber === 3) {
      // Attributes & Assignment: Colors and sizes are selected
      // Also softly verify that every color has at least one image assigned
      return (
        colors.length > 0 &&
        sizes.length > 0 &&
        colors.every((c) => colorImages[c] && colorImages[c].length > 0)
      );
    }
    if (stepNumber === 4) {
      return (
        productData.description.trim().length > 0 &&
        productData.specifications.trim().length > 0 &&
        productData.wash_care.trim().length > 0
      );
    }
    return true;
  };

  // Uploader to Central Media Pool
  const handleMediaPoolUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    try {
      setMediaPoolUploading(true);
      setErrorMsg('');
      const urls = await Promise.all(
        files.map((f) => uploadImage('product-images', f))
      );
      setMediaPool((prev) => [...prev, ...urls]);
      setSessionUploadedUrls((prev) => [...prev, ...urls]);
      setSuccessMsg(`Successfully uploaded ${files.length} image(s) to pool!`);
    } catch {
      setErrorMsg('Failed to upload some images.');
    } finally {
      setMediaPoolUploading(false);
      e.target.value = '';
    }
  };

  const deleteFromPool = async (index: number) => {
    const deletedUrl = mediaPool[index];
    setMediaPool((prev) => prev.filter((_, i) => i !== index));
    // Clean up color mappings
    setColorImages((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((color) => {
        next[color] = next[color].filter((url) => url !== deletedUrl);
      });
      return next;
    });

    // If it's a newly uploaded image during this session, delete it from storage immediately
    if (sessionUploadedUrls.includes(deletedUrl)) {
      setSessionUploadedUrls((prev) => prev.filter((url) => url !== deletedUrl));
      await deleteImage('product-images', deletedUrl);
    }
  };

  // Size chart single uploader
  const handleSizeChartUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setSizeChartUploading(true);
      setErrorMsg('');
      const url = await uploadImage('size-charts', file);

      // If we already uploaded a size chart in this session, delete the old one from storage first
      const oldSessionSizeChart = productData.size_chart;
      if (oldSessionSizeChart && sessionUploadedUrls.includes(oldSessionSizeChart)) {
        setSessionUploadedUrls((prev) => prev.filter((u) => u !== oldSessionSizeChart));
        await deleteImage('size-charts', oldSessionSizeChart);
      }

      setProductData((prev) => ({ ...prev, size_chart: url }));
      setSessionUploadedUrls((prev) => [...prev, url]);
      setSuccessMsg('Size chart uploaded successfully!');
    } catch {
      setErrorMsg('Failed to upload size chart.');
    } finally {
      setSizeChartUploading(false);
    }
  };

  // Variant Inputs custom values
  const handleVariantInputChange = (
    color: string,
    size: string,
    field: string,
    value: string
  ) => {
    const key = `${color}-${size}`;
    setVariantInputs((prev) => {
      const current = prev[key] || {
        price: defaultPrice,
        discount: defaultDiscount,
        stock: defaultStock,
        sku: '',
        gst_rate: String(computeDefaultGstRate(Number(defaultPrice) - (Number(defaultPrice) * Number(defaultDiscount)) / 100)),
      };
      
      const updated = { ...current, [field]: value };
      
      // Auto-update GST Rate when price or discount changes (<= 2500 -> 5%, > 2500 -> 18%)
      if (field === 'price' || field === 'discount') {
        const p = Number(field === 'price' ? value : updated.price) || 0;
        const d = Number(field === 'discount' ? value : updated.discount) || 0;
        const sellingPrice = Math.max(0, p - (p * d) / 100);
        updated.gst_rate = String(computeDefaultGstRate(sellingPrice));
      }

      return {
        ...prev,
        [key]: updated,
      };
    });
  };

  const handleDefaultPriceChange = (val: string) => {
    setDefaultPrice(val);
    const mrp = Number(val) || 0;
    const disc = Number(defaultDiscount) || 0;
    const sellingPrice = Math.max(0, mrp - (mrp * disc) / 100);
    const autoGst = String(computeDefaultGstRate(sellingPrice));
    setDefaultGstRate(autoGst);

    setVariantInputs((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((key) => {
        next[key] = {
          ...next[key],
          price: val,
          gst_rate: autoGst,
        };
      });
      return next;
    });
  };

  const handleDefaultGstRateChange = (val: string) => {
    setDefaultGstRate(val);
    setVariantInputs((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((key) => {
        next[key] = {
          ...next[key],
          gst_rate: val,
        };
      });
      return next;
    });
  };

  const handleDefaultDiscountChange = (val: string) => {
    setDefaultDiscount(val);
    setVariantInputs((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((key) => {
        next[key] = {
          ...next[key],
          discount: val,
        };
      });
      return next;
    });
  };

  const handleDefaultStockChange = (val: string) => {
    setDefaultStock(val);
    setVariantInputs((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((key) => {
        next[key] = {
          ...next[key],
          stock: val,
        };
      });
      return next;
    });
  };

  // Color selection triggers
  const addColorTag = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const val = colorInput.trim();
      if (!val) return;
      if (!colors.includes(val)) {
        setColors((prev) => [...prev, val]);
      }
      setColorInput('');
    }
  };

  const removeColorTag = (col: string) => {
    setColors((prev) => prev.filter((c) => c !== col));
    setColorImages((prev) => {
      const next = { ...prev };
      delete next[col];
      return next;
    });
  };

  // Sizes selection triggers
  const toggleSize = (sz: string) => {
    setSizes((prev) =>
      prev.includes(sz) ? prev.filter((s) => s !== sz) : [...prev, sz]
    );
  };

  const addCustomSizeTag = (e: React.FormEvent) => {
    e.preventDefault();
    const val = customSize.trim();
    if (!val) return;
    if (!sizes.includes(val)) {
      setSizes((prev) => [...prev, val]);
    }
    setCustomSize('');
  };

  // Save/Submit triggers with Dynamic Status Progress indicators
  const handleSubmit = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    if (selectedCategoryIds.length === 0) {
      setErrorMsg('Please select at least one category.');
      return;
    }

    try {
      setIsSubmitting(true);

      // Step 1 status
      setSubmitStatus('Validating product datasets...');
      await new Promise((r) => setTimeout(r, 600));

      const productPayload = {
        title: productData.title.trim(),
        slug: productData.slug.trim() ? slugify(productData.slug) : null,
        seo_title: productData.seo_title.trim() || null,
        seo_description: productData.seo_description.trim() || null,
        description: productData.description.trim(),
        specifications: productData.specifications.trim(),
        wash_care: productData.wash_care.trim(),
        category_id: selectedCategoryIds[0] || null,
        size_chart: productData.size_chart,
        split_variants: productData.split_variants,
      };

      const variantsPayload: any[] = [];
      colors.forEach((color) => {
        sizes.forEach((size) => {
          const key = `${color}-${size}`;
          const input = variantInputs[key] || {
            price: defaultPrice,
            discount: defaultDiscount,
            stock: defaultStock,
            sku: '',
          };
          const mrpVal = parseFloat(input.price) || 0;
          const discVal = parseFloat(input.discount) || 0;
          const autoGst = computeDefaultGstRate(mrpVal - (mrpVal * discVal) / 100);
          const gstRateVal = input.gst_rate !== undefined && input.gst_rate !== '' ? parseFloat(input.gst_rate) : autoGst;

          variantsPayload.push({
            color,
            size,
            stock: parseInt(input.stock, 10) || 0,
            price: mrpVal,
            discount: discVal,
            gst_rate: isNaN(gstRateVal) ? autoGst : gstRateVal,
            sku: input.sku || null,
            images: colorImages[color] || [],
          });
        });
      });

      const payload = {
        product: productPayload,
        variants: variantsPayload,
        category_ids: selectedCategoryIds,
      };

      // Step 2 status
      setSubmitStatus(
        editingProduct ? 'Updating base product record...' : 'Creating base product entry...'
      );
      await new Promise((r) => setTimeout(r, 500));

      // Step 3 status
      setSubmitStatus('Generating variations matrix and mapping color galleries...');
      
      if (editingProduct && editingProduct.id) {
        const { error } = await editProduct(editingProduct.id, payload as any);
        if (error) throw error;
        setSubmitStatus('Finalizing database synchronization...');
        await new Promise((r) => setTimeout(r, 400));
        setSuccessMsg('Product and variants updated successfully!');
      } else {
        const { error } = await addProduct(payload as any);
        if (error) throw error;
        setSubmitStatus('Finalizing database synchronization...');
        await new Promise((r) => setTimeout(r, 400));
        setSuccessMsg('Product and variants added successfully!');
      }

      setSessionUploadedUrls([]);
      onClose();
    } catch (err: any) {
      console.error(err);
      setErrorMsg(
        typeof err === 'string'
          ? err
          : err?.message || 'Failed to save product configurations.'
      );
    } finally {
      setIsSubmitting(false);
      setSubmitStatus('');
    }
  };

  const inputCls =
    'px-3 py-2 text-xs border border-brand-cream-dark rounded bg-white outline-none focus:border-brand-brown font-sans w-full transition-all disabled:opacity-50';
  const labelCls =
    'text-[9px] font-bold text-brand-dark/50 uppercase tracking-wider block mb-1';

  // Stepper Component
  const RenderStepperBar = () => {
    const steps = [
      { num: 1, label: 'Identity' },
      { num: 2, label: 'Media Gallery' },
      { num: 3, label: 'Variants Config' },
      { num: 4, label: 'Details' },
    ];

    return (
      <div className="flex items-center justify-between border-b border-brand-cream-dark/60 pb-5 mb-6">
        {steps.map((st, index) => {
          const isCompleted = isStepValid(st.num);
          const isActive = step === st.num;

          return (
            <React.Fragment key={st.num}>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  if (
                    st.num < step ||
                    Array.from({ length: st.num - 1 }, (_, i) => i + 1).every(
                      (s) => isStepValid(s)
                    )
                  ) {
                    setStep(st.num);
                  }
                }}
                className="flex items-center space-x-2.5 focus:outline-none group cursor-pointer disabled:opacity-50"
              >
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold transition-all border ${
                    isActive
                      ? 'bg-brand-brown border-brand-brown text-white ring-4 ring-brand-brown/10'
                      : isCompleted
                      ? 'bg-green-50 border-green-300 text-green-700'
                      : 'bg-white border-brand-cream-dark text-brand-dark/40 group-hover:border-brand-brown/50 group-hover:text-brand-brown'
                  }`}
                >
                  {isCompleted ? <Check className="w-3.5 h-3.5" /> : st.num}
                </span>
                <span
                  className={`text-[9px] font-bold uppercase tracking-wider transition-colors ${
                    isActive
                      ? 'text-brand-brown'
                      : 'text-brand-dark/45 group-hover:text-brand-brown'
                  }`}
                >
                  {st.label}
                </span>
              </button>
              {index < steps.length - 1 && (
                <div
                  className={`h-px flex-1 mx-3 ${
                    isStepValid(st.num) ? 'bg-green-300' : 'bg-brand-cream-dark/50'
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-fade-in relative">
      <div className="lg:col-span-2 bg-white border border-brand-cream-dark rounded-xl p-6 shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b border-brand-cream-dark pb-3">
          <h4 className="font-serif text-sm text-brand-dark uppercase tracking-wider">
            {editingProduct
              ? `Edit Product: ${editingProduct.title}`
              : 'Add New Premium Garment'}
          </h4>
          <span className="text-[9px] font-bold text-brand-dark/40 uppercase bg-brand-cream px-2.5 py-1 rounded">
            Step {step} of 4
          </span>
        </div>

        <RenderStepperBar />

        {/* Step 1: Identity */}
        {step === 1 && (
          <div className="space-y-5">
            <div className="flex flex-col">
              <label className={labelCls}>Product Title</label>
              <input
                required
                disabled={isSubmitting}
                value={productData.title}
                onChange={(e) => {
                  const nextTitle = e.target.value;
                  setProductData((p) => ({
                    ...p,
                    title: nextTitle,
                    slug: !slugTouched ? slugify(nextTitle) : p.slug,
                  }));
                }}
                className={inputCls}
                placeholder="e.g. Premium Cotton Polo"
              />

              <label className="flex items-center space-x-2 pt-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  disabled={isSubmitting}
                  checked={Boolean(productData.is_couple_product)}
                  onChange={(e) =>
                    setProductData((p) => ({ ...p, is_couple_product: e.target.checked }))
                  }
                  className="w-4 h-4 text-brand-brown rounded border-brand-cream-dark focus:ring-brand-brown cursor-pointer"
                />
                <span className="text-xs font-bold uppercase tracking-wider text-brand-dark">
                  Is Couple Product? (Dual Sizes for Men & Women)
                </span>
              </label>
            </div>

            <div className="flex flex-col space-y-4">
              <div className="flex items-center justify-between">
                <label className={labelCls}>Product Categories</label>
                <span className="text-[9px] font-bold text-brand-dark/40 uppercase bg-brand-cream px-2 py-0.5 rounded">
                  {selectedCategoryIds.length} Selected
                </span>
              </div>

              {/* Selected Categories Badges */}
              {selectedCategoryIds.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 p-3 bg-brand-cream/10 border border-brand-cream-dark/40 rounded-xl">
                  {selectedCategoryIds.map((id) => {
                    const cat = categories.find((c) => c.id === id);
                    if (!cat) return null;
                    const parentCat = cat.parent_id ? categories.find((c) => c.id === cat.parent_id) : null;
                    return (
                      <span
                        key={id}
                        className="inline-flex items-center gap-1 bg-brand-cream text-brand-brown border border-brand-cream-dark/70 text-[9px] font-bold px-2 py-1 rounded-full uppercase tracking-wider shadow-3xs"
                      >
                        {parentCat ? `${parentCat.name} > ` : ''}{cat.name}
                        <button
                          type="button"
                          onClick={() => setSelectedCategoryIds((prev) => prev.filter((x) => x !== id))}
                          className="hover:text-red-600 transition-colors p-0.5 rounded-full hover:bg-brand-cream-dark/30 ml-0.5 cursor-pointer"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-4 border border-dashed border-brand-cream-dark/40 rounded-xl bg-brand-cream/5 text-[9px] font-bold text-brand-dark/35 uppercase tracking-widest animate-pulse">
                  Select categories below to link this product
                </div>
              )}

              {/* Interactive Category Selector Grid */}
              <div className="space-y-3">
                {categories
                  .filter((c) => !c.parent_id)
                  .map((parent) => {
                    const subCategories = categories.filter((c) => c.parent_id === parent.id);
                    const isParentChecked = selectedCategoryIds.includes(parent.id);
                    const selectedSubCount = subCategories.filter((sub) => selectedCategoryIds.includes(sub.id)).length;

                    return (
                      <div
                        key={parent.id}
                        className="border border-brand-cream-dark/60 rounded-xl overflow-hidden bg-white shadow-3xs hover:border-brand-cream-dark transition-colors"
                      >
                        {/* Parent Row */}
                        <div className="flex items-center justify-between p-3.5 bg-brand-cream/5 border-b border-brand-cream-dark/40">
                          <label className="flex items-center gap-2.5 font-sans text-xs font-bold text-brand-dark cursor-pointer select-none">
                            <input
                              type="checkbox"
                              disabled={isSubmitting}
                              checked={isParentChecked}
                              onChange={() => {
                                setSelectedCategoryIds((prev) =>
                                  prev.includes(parent.id)
                                    ? prev.filter((id) => id !== parent.id)
                                    : [...prev, parent.id]
                                );
                              }}
                              className="rounded border-brand-cream-dark text-brand-brown focus:ring-brand-brown w-4 h-4 cursor-pointer"
                            />
                            <span className="uppercase tracking-wider font-serif text-brand-dark font-black">{parent.name}</span>
                          </label>
                          
                          {selectedSubCount > 0 && (
                            <span className="text-[8px] font-black text-brand-brown uppercase bg-brand-cream/40 px-2 py-0.5 rounded-full">
                              {selectedSubCount} Subcategories
                            </span>
                          )}
                        </div>

                        {/* Subcategories Pill Grid */}
                        {subCategories.length > 0 && (
                          <div className="p-4 bg-brand-cream/5">
                            <div className="flex flex-wrap gap-2">
                              {subCategories.map((sub) => {
                                const isSubChecked = selectedCategoryIds.includes(sub.id);
                                return (
                                  <button
                                    key={sub.id}
                                    type="button"
                                    disabled={isSubmitting}
                                    onClick={() => {
                                      setSelectedCategoryIds((prev) =>
                                        prev.includes(sub.id)
                                          ? prev.filter((id) => id !== sub.id)
                                          : [...prev, sub.id]
                                      );
                                    }}
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[10px] font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                                      isSubChecked
                                        ? 'bg-brand-brown text-white border-brand-brown shadow-2xs scale-[1.02]'
                                        : 'bg-white text-brand-dark/75 border-brand-cream-dark/75 hover:bg-brand-cream/15 hover:border-brand-cream-dark'
                                    }`}
                                  >
                                    {isSubChecked && <Check className="w-3 h-3" />}
                                    {sub.name}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Media Gallery Central Pool (Shopify Style) */}
        {step === 2 && (
          <div className="space-y-6">
            <div className="flex flex-col space-y-2.5">
              <label className={labelCls}>Product Images Pool</label>
              <p className="text-[8.5px] text-brand-dark/45 uppercase tracking-widest leading-normal mb-1">Upload all product images here. You will assign them to specific colors in the next step.</p>
              
              <label className="flex flex-col items-center justify-center border border-dashed border-brand-cream-dark rounded-xl px-6 py-8 bg-brand-cream/5 hover:bg-brand-cream/15 transition-all cursor-pointer text-center group">
                <Upload className="w-6 h-6 text-brand-brown mb-2 group-hover:scale-110 transition-transform" />
                <span className="font-serif text-[10.5px] font-bold text-brand-dark tracking-wider uppercase mb-1">
                  {mediaPoolUploading ? 'Uploading to Pool...' : 'Upload General Media Pool'}
                </span>
                <span className="text-[8px] text-brand-dark/40 uppercase tracking-widest">Supports multiple files, jpeg/png formats.</span>
                <input type="file" multiple accept="image/*" disabled={mediaPoolUploading || isSubmitting} onChange={handleMediaPoolUpload} className="hidden" />
              </label>

              {/* Pool Gallery View */}
              {mediaPool.length > 0 ? (
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 mt-4 border-t border-brand-cream-dark/40 pt-4">
                  {mediaPool.map((url, i) => (
                    <div key={i} className="relative aspect-3/4 bg-brand-cream border border-brand-cream-dark rounded-md overflow-hidden group shadow-3xs">
                      <SafeImage src={url} alt={`pool-media-${i}`} fill showHoverEffect={false} className="object-cover" sizes="120px" />
                      <div className="absolute inset-0 bg-brand-dark/65 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <button type="button" disabled={isSubmitting} onClick={() => deleteFromPool(i)} className="p-1 rounded bg-white text-red-600 hover:bg-red-50 cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-10 border border-brand-cream-dark/30 rounded-xl bg-brand-cream/5 text-[9.5px] font-bold text-brand-dark/35 uppercase tracking-widest">
                  No media uploaded yet.
                </div>
              )}
            </div>

            {/* Size Chart Image Section */}
            <div className="border-t border-brand-cream-dark/60 pt-5 space-y-3">
              <label className={labelCls}>Size Chart Image</label>
              <div className="flex flex-col sm:flex-row items-center gap-4">
                <label className="flex items-center space-x-2.5 border border-brand-cream-dark rounded px-4 py-2 bg-white hover:bg-brand-cream cursor-pointer text-[10px] font-bold text-brand-dark tracking-wider uppercase transition-colors shrink-0">
                  <Upload className="w-4 h-4 text-brand-brown" />
                  <span>{sizeChartUploading ? 'Uploading Size Chart...' : 'Change Size Chart'}</span>
                  <input type="file" accept="image/*" disabled={sizeChartUploading || isSubmitting} onChange={handleSizeChartUpload} className="hidden" />
                </label>
                
                {productData.size_chart && (
                  <div className="relative w-20 h-14 bg-brand-cream border border-brand-cream-dark rounded overflow-hidden">
                    <SafeImage src={productData.size_chart} alt="size-chart" fill showHoverEffect={false} className="object-cover" sizes="80px" />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Attributes, Default values & Shopify-style Image Assignment */}
        {step === 3 && (
          <div className="space-y-6 max-h-[500px] overflow-y-auto pr-1">
            {/* Sizes & Colors checklists */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="flex flex-col">
                <label className={labelCls}>Sizes Configured</label>
                <div className="flex flex-wrap gap-1 mb-2.5 border border-brand-cream-dark bg-brand-cream/5 p-2 rounded-lg min-h-[44px]">
                  {sizes.map((sz) => (
                    <span key={sz} className="flex items-center space-x-0.5 px-2 py-0.5 bg-white border border-brand-cream-dark text-brand-dark font-bold text-[8.5px] rounded animate-fade-in">
                      <span>{sz}</span>
                      <button type="button" disabled={isSubmitting} onClick={() => toggleSize(sz)} className="text-red-500 hover:text-red-700 font-bold focus:outline-none"><X className="w-2.5 h-2.5" /></button>
                    </span>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1 mb-2">
                  {STANDARD_SIZES.map((sz) => (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      key={sz}
                      onClick={() => toggleSize(sz)}
                      className={`px-2 py-1 border rounded text-[9px] font-bold transition-all cursor-pointer ${
                        sizes.includes(sz) ? 'bg-brand-brown border-brand-brown text-white shadow-xs' : 'bg-white border-brand-cream-dark text-brand-dark hover:border-brand-brown/40'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input type="text" disabled={isSubmitting} value={customSize} onChange={(e) => setCustomSize(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCustomSizeTag(e); } }} placeholder="e.g. 4XL" className={inputCls + ' max-w-[130px]'} />
                  <button type="button" disabled={isSubmitting} onClick={addCustomSizeTag} className="text-[8.5px] text-brand-brown font-bold tracking-wider uppercase border border-brand-cream-dark px-3 rounded hover:bg-brand-cream cursor-pointer transition-colors">Add</button>
                </div>
              </div>

              <div className="flex flex-col">
                <label className={labelCls}>Colors tags (hit Enter to save)</label>
                <div className="flex flex-wrap gap-1 mb-2.5 border border-brand-cream-dark bg-brand-cream/5 p-2 rounded-lg min-h-[44px]">
                  {colors.map((col) => (
                    <span key={col} className="flex items-center space-x-0.5 px-2 py-0.5 bg-white border border-brand-cream-dark text-brand-dark/85 font-semibold text-[8.5px] rounded animate-fade-in">
                      <span>{col}</span>
                      <button type="button" disabled={isSubmitting} onClick={() => removeColorTag(col)} className="text-red-500 hover:text-red-700 font-bold focus:outline-none"><X className="w-2.5 h-2.5" /></button>
                    </span>
                  ))}
                </div>
                <input type="text" disabled={isSubmitting} value={colorInput} onChange={(e) => setColorInput(e.target.value)} onKeyDown={addColorTag} placeholder="e.g. Navy Blue" className={inputCls} />
              </div>
            </div>

            {/* Quick Pricing & Stock Defaults */}
{(() => {
  const defaultMrpNum = Number(defaultPrice) || 0;
  const defaultDiscNum = Number(defaultDiscount) || 0;

  // Step 1: Calculate discount amount
  const defaultDiscAmount = (defaultMrpNum * defaultDiscNum) / 100;

  // Step 2: Price after discount = Taxable Price
  const defaultTaxablePrice = Math.max(0, defaultMrpNum - defaultDiscAmount);

  // Step 3: Determine GST Rate (Threshold checked on Taxable Price)
  const autoDefaultGst = defaultTaxablePrice > 2500 ? 18 : 5;
  const effectiveDefaultGst = defaultGstRate !== undefined && defaultGstRate !== '' ? Number(defaultGstRate) : autoDefaultGst;

  // Step 4: Calculate GST on Taxable Price
  const defaultGstAmount = (defaultTaxablePrice * effectiveDefaultGst) / 100;

  // Step 5: Final Customer Price (Taxable Price + GST)
  const defaultSellingPrice = defaultTaxablePrice + defaultGstAmount;

  // Step 6: GST Split
  const defaultCgstAmount = defaultGstAmount / 2;
  const defaultSgstAmount = defaultGstAmount / 2;

  const isCustomGst = defaultGstRate !== undefined && defaultGstRate !== '';

  return (
    <div className="border border-brand-cream-dark bg-brand-cream/10 rounded-xl p-4.5 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-brand-cream-dark/40">
        <div>
          <h5 className="font-serif text-xs font-bold text-brand-dark uppercase tracking-wider">
            Configure Pricing, GST & Stock Defaults
          </h5>
          <p className="text-[10px] text-brand-dark/60 mt-0.5">
            Discount is applied to the original price first, then GST is calculated on the discounted taxable price.
          </p>
        </div>
        <span className="bg-emerald-100 text-emerald-800 font-bold text-[9px] px-2.5 py-1 rounded-full border border-emerald-300 uppercase tracking-wide">
          Tax Inclusive Final Pricing
        </span>
      </div>

      {/* Input Form Fields */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
        {/* Input 1: Original MRP */}
        <div>
          <label className={labelCls}>Original MRP (₹)</label>
          <input
            type="number"
            value={defaultPrice}
            onChange={(e) => handleDefaultPriceChange(e.target.value)}
            className={inputCls}
            placeholder="e.g. 740"
          />
          <span className="text-[9px] text-brand-dark/50 block mt-1">Base catalog MRP</span>
        </div>

        {/* Input 2: Discount */}
        <div>
          <label className={labelCls}>Discount (%)</label>
          <input
            type="number"
            min="0"
            max="100"
            value={defaultDiscount}
            onChange={(e) => handleDefaultDiscountChange(e.target.value)}
            className={inputCls}
            placeholder="e.g. 20"
          />
          <div className="mt-1 flex items-center justify-between text-[9px]">
            <span className="text-brand-dark/60">Taxable Value:</span>
            <span className="font-bold text-brand-dark">₹{defaultTaxablePrice.toFixed(2)}</span>
          </div>
        </div>

        {/* Input 3: GST Rate */}
        <div>
          <div className="flex items-center justify-between">
            <label className={labelCls}>GST Rate (%)</label>
            <span className={`text-[8px] px-1.5 py-0.2 rounded font-semibold ${isCustomGst ? 'bg-amber-100 text-amber-800' : 'bg-brand-cream text-brand-brown'}`}>
              {isCustomGst ? 'Custom' : `Auto (${autoDefaultGst}%)`}
            </span>
          </div>
          <input
            type="number"
            step="0.01"
            min="0"
            max="100"
            value={defaultGstRate}
            onChange={(e) => handleDefaultGstRateChange(e.target.value)}
            className={inputCls + ' font-bold text-brand-brown'}
            placeholder={`${autoDefaultGst}`}
          />
          <div className="mt-1 flex items-center justify-between text-[9px]">
            <span className="text-brand-dark/60">Calculated GST:</span>
            <span className="font-semibold text-brand-dark">₹{defaultGstAmount.toFixed(2)}</span>
          </div>
        </div>

        {/* Input 4: Stock */}
        <div>
          <label className={labelCls}>Default Stock</label>
          <input
            type="number"
            value={defaultStock}
            onChange={(e) => handleDefaultStockChange(e.target.value)}
            className={inputCls}
            placeholder="e.g. 100"
          />
          <span className="text-[9px] text-brand-dark/50 block mt-1">Available inventory</span>
        </div>
      </div>

      {/* Live Waterfall Flow & Tax Calculation Summary */}
      <div className="bg-white border border-brand-cream-dark p-3.5 rounded-lg space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-serif font-bold text-brand-dark uppercase tracking-wider text-[10px]">
            Price & GST Calculation Waterfall
          </span>
          <div className="group relative flex items-center cursor-pointer text-brand-dark/60 hover:text-brand-dark">
            <span className="text-[10px] font-medium mr-1">Calculation Info</span>
            <span className="w-3.5 h-3.5 rounded-full bg-brand-cream-dark/30 flex items-center justify-center text-[9px] font-bold">?</span>
            <div className="absolute right-0 bottom-full mb-1.5 hidden group-hover:block w-72 p-2.5 bg-brand-dark text-white text-[9px] rounded shadow-lg z-10 leading-relaxed">
              <p className="font-bold text-brand-cream mb-1">Forward Tax Calculation Formula:</p>
              1. <strong>Discounted Taxable Price</strong> = ₹{defaultMrpNum.toFixed(2)} - {defaultDiscNum}% = <strong>₹{defaultTaxablePrice.toFixed(2)}</strong><br />
              2. <strong>GST ({effectiveDefaultGst}%)</strong> = ₹{defaultTaxablePrice.toFixed(2)} × {effectiveDefaultGst}% = <strong>₹{defaultGstAmount.toFixed(2)}</strong><br />
              3. <strong>Final Customer Payable</strong> = ₹{defaultTaxablePrice.toFixed(2)} + ₹{defaultGstAmount.toFixed(2)} = <strong>₹{defaultSellingPrice.toFixed(2)}</strong>
            </div>
          </div>
        </div>

        {/* 5-Step Waterfall Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 text-[10px] items-stretch">
          {/* Step 1: Original Price */}
          <div className="bg-gray-50 border border-gray-200 p-2 rounded flex flex-col justify-between">
            <div>
              <span className="text-brand-dark/50 block text-[8px] uppercase font-bold tracking-wider">Step 1</span>
              <span className="text-brand-dark font-medium block text-[9.5px]">Original Price</span>
            </div>
            <span className="font-bold text-brand-dark text-xs mt-1">₹{defaultMrpNum.toFixed(2)}</span>
          </div>

          {/* Step 2: Discount */}
          <div className="bg-red-50/60 border border-red-200 p-2 rounded flex flex-col justify-between">
            <div>
              <span className="text-red-500 block text-[8px] uppercase font-bold tracking-wider">Step 2</span>
              <span className="text-red-700 font-medium block text-[9.5px]">Discount ({defaultDiscNum}%)</span>
            </div>
            <span className="font-bold text-red-600 text-xs mt-1">-₹{defaultDiscAmount.toFixed(2)}</span>
          </div>

          {/* Step 3: Taxable Price */}
          <div className="bg-blue-50/50 border border-blue-200 p-2 rounded flex flex-col justify-between">
            <div>
              <span className="text-blue-600 block text-[8px] uppercase font-bold tracking-wider">Step 3</span>
              <span className="text-blue-900 font-medium block text-[9.5px]">Taxable Price</span>
            </div>
            <span className="font-bold text-blue-900 text-xs mt-1">₹{defaultTaxablePrice.toFixed(2)}</span>
          </div>

          {/* Step 4: GST Addition */}
          <div className="bg-amber-50/50 border border-amber-200 p-2 rounded flex flex-col justify-between">
            <div>
              <span className="text-amber-700 block text-[8px] uppercase font-bold tracking-wider">Step 4</span>
              <span className="text-amber-900 font-medium block text-[9.5px]">GST ({effectiveDefaultGst}%)</span>
            </div>
            <div>
              <span className="font-bold text-amber-800 text-xs block mt-1">+₹{defaultGstAmount.toFixed(2)}</span>
              <div className="text-[7.5px] text-amber-700 mt-0.5 flex justify-between border-t border-amber-200/50 pt-0.5 font-mono">
                <span>C: ₹{defaultCgstAmount.toFixed(2)}</span>
                <span>S: ₹{defaultSgstAmount.toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* Step 5: Final Customer Payable */}
          <div className="bg-emerald-50 border-2 border-emerald-500/50 p-2 rounded flex flex-col justify-between shadow-sm">
            <div>
              <span className="text-emerald-700 block text-[8px] uppercase font-extrabold tracking-wider">Step 5</span>
              <span className="text-emerald-900 font-bold block text-[9.5px]">Customer Pays</span>
              <span className="text-[7.5px] text-emerald-700 block">(Inclusive of GST)</span>
            </div>
            <span className="font-black text-emerald-700 text-xs mt-1">₹{defaultSellingPrice.toFixed(2)}</span>
          </div>
        </div>

        {/* Summary Bar */}
        <div className="pt-2 border-t border-brand-cream-dark/30 flex flex-wrap items-center justify-between gap-2 text-[9px] bg-slate-50 -mx-3.5 -mb-3.5 p-2.5 rounded-b-lg">
          <div className="flex items-center space-x-1.5 text-brand-dark/75">
            <span className="font-medium">Summary:</span>
            <span className="text-brand-dark">
              Taxable Price (<strong>₹{defaultTaxablePrice.toFixed(2)}</strong>) + GST {effectiveDefaultGst}% (<strong>₹{defaultGstAmount.toFixed(2)}</strong>) = Customer Payable (<strong>₹{defaultSellingPrice.toFixed(2)}</strong>)
            </span>
          </div>

          <div className="flex items-center space-x-2 text-[8.5px]">
            <span className="bg-white border border-gray-200 text-brand-dark/70 px-2 py-0.5 rounded font-mono">
              CGST ({(effectiveDefaultGst / 2).toFixed(1)}%): <strong className="text-brand-dark">₹{defaultCgstAmount.toFixed(2)}</strong>
            </span>
            <span className="bg-white border border-gray-200 text-brand-dark/70 px-2 py-0.5 rounded font-mono">
              SGST ({(effectiveDefaultGst / 2).toFixed(1)}%): <strong className="text-brand-dark">₹{defaultSgstAmount.toFixed(2)}</strong>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
})()}
            {/* Colors Config Grid - Assigning Pool Images (Shopify Style) */}
            <div className="space-y-4">
              <h5 className="font-serif text-xs font-bold text-brand-dark uppercase tracking-wider">Colors Galleries & Size Variations</h5>
              
              {colors.map((color) => {
                const imagesForColor = colorImages[color] || [];
                return (
                  <div key={color} className="border border-brand-cream-dark/60 rounded-xl p-4 bg-brand-cream/5 space-y-3">
                    
                    {/* Header */}
                    <div className="flex items-center justify-between border-b border-brand-cream-dark/30 pb-2.5">
                      <div className="flex items-center space-x-2">
                        <div className="w-3.5 h-3.5 rounded-full border border-brand-cream-dark" style={{ backgroundColor: color.toLowerCase() }} />
                        <span className="font-serif text-[11px] font-bold text-brand-dark uppercase tracking-wider">{color} Gallery</span>
                      </div>
                      
                      <button
                        type="button"
                        onClick={() => setActiveAssignColor(color)}
                        className="flex items-center space-x-1.5 px-3 py-1.5 bg-brand-brown hover:bg-brand-brown-dark text-white rounded text-[8.5px] font-bold tracking-widest uppercase transition-colors shadow-3xs cursor-pointer"
                      >
                        <Upload className="w-3 h-3" />
                        <span>Assign Images ({imagesForColor.length})</span>
                      </button>
                    </div>

                    {/* Color Assigned Thumbnails */}
                    {imagesForColor.length > 0 ? (
                      <div className="grid grid-cols-5 sm:grid-cols-8 gap-2">
                        {imagesForColor.map((url, i) => (
                          <div key={i} className="relative aspect-3/4 rounded border border-brand-cream-dark overflow-hidden bg-white">
                            <SafeImage src={url} alt={`${color}-thumbnail-${i}`} fill showHoverEffect={false} className="object-cover" sizes="50px" />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[8.5px] text-red-600 font-bold uppercase tracking-wider italic">
                        ⚠️ Please click "Assign Images" to assign pictures from the pool to this color.
                      </p>
                    )}

                    {/* Sizes Config Rows */}
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[10px] border-collapse">
                        <thead>
                          <tr className="border-b border-brand-cream-dark/30 text-[8px] font-bold uppercase text-brand-dark/45">
                            <th className="py-1 w-12">Size</th>
                            <th className="py-1 px-2">MRP (₹)</th>
                            <th className="py-1 px-2">Discount (%)</th>
                            <th className="py-1 px-2">Customer Price</th>
                            <th className="py-1 px-2">GST Rate (%)</th>
                            <th className="py-1 px-2">Tax Breakdown (Base + GST)</th>
                            <th className="py-1 px-2">Stock</th>
                            <th className="py-1 px-2">SKU (Optional)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sizes.map((size) => {
                            const key = `${color}-${size}`;
                            const input = variantInputs[key] || {
                              price: defaultPrice,
                              discount: defaultDiscount,
                              stock: defaultStock,
                              sku: '',
                              gst_rate: String(computeDefaultGstRate(defaultPrice)),
                            };

                            const b = computeStep5PriceBreakdown(input.price, input.discount, input.gst_rate);

                            return (
                              <tr key={size} className="border-b border-brand-cream-dark/20 last:border-0">
                                <td className="py-1.5 font-bold text-brand-dark">{size}</td>
                                <td className="py-1 px-2">
                                  <input type="number" required value={input.price} onChange={(e) => handleVariantInputChange(color, size, 'price', e.target.value)} className="w-16 px-1.5 py-0.5 text-[10px] border border-brand-cream-dark rounded outline-none" />
                                </td>
                                <td className="py-1 px-2">
                                  <input type="number" min="0" max="100" value={input.discount} onChange={(e) => handleVariantInputChange(color, size, 'discount', e.target.value)} className="w-12 px-1.5 py-0.5 text-[10px] border border-brand-cream-dark rounded outline-none" />
                                </td>
                                <td className="py-1 px-2">
                                  <span className="font-bold text-blue-900 text-[10px]">₹{b.taxablePrice.toFixed(2)}</span>
                                </td>
                                <td className="py-1 px-2">
                                  <input type="number" step="0.01" min="0" max="100" value={input.gst_rate} onChange={(e) => handleVariantInputChange(color, size, 'gst_rate', e.target.value)} className="w-14 px-1.5 py-0.5 text-[10px] border border-brand-cream-dark rounded outline-none font-bold text-brand-brown" />
                                </td>
                                <td className="py-1 px-2">
                                  <div className="flex flex-col text-[8.5px] leading-tight font-mono">
                                    <span className="font-semibold text-amber-800">+₹{b.gstAmount.toFixed(2)} GST ({b.effectiveGst}%)</span>
                                    <span className="text-gray-500">C: ₹{b.cgstAmount.toFixed(2)} | S: ₹{b.sgstAmount.toFixed(2)}</span>
                                  </div>
                                </td>
                                <td className="py-1 px-2">
                                  <span className="font-black text-emerald-700 text-[10.5px]">₹{b.finalCustomerPrice.toFixed(2)}</span>
                                </td>
                                <td className="py-1 px-2">
                                  <input type="number" required value={input.stock} onChange={(e) => handleVariantInputChange(color, size, 'stock', e.target.value)} className="w-12 px-1.5 py-0.5 text-[10px] border border-brand-cream-dark rounded outline-none" />
                                </td>
                                <td className="py-1 px-2">
                                  <input type="text" value={input.sku} onChange={(e) => handleVariantInputChange(color, size, 'sku', e.target.value)} className="w-20 px-1.5 py-0.5 text-[10px] border border-brand-cream-dark rounded outline-none" placeholder="SKU-123" />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 4: Details */}
        {step === 4 && (
          <div className="space-y-4">
            <div className="flex flex-col">
              <label className={labelCls}>Description</label>
              <textarea
                disabled={isSubmitting}
                value={productData.description}
                onChange={(e) =>
                  setProductData((p) => ({ ...p, description: e.target.value }))
                }
                className={inputCls + ' h-24 resize-none'}
                placeholder="Details of drape, cut and premium organic materials..."
              />
            </div>
            <div className="flex flex-col">
              <label className={labelCls}>Specifications</label>
              <textarea
                disabled={isSubmitting}
                value={productData.specifications}
                onChange={(e) =>
                  setProductData((p) => ({ ...p, specifications: e.target.value }))
                }
                className={inputCls + ' h-20 resize-none'}
                placeholder="e.g. 100% Pima Cotton, 220 GSM..."
              />
            </div>
            <div className="flex flex-col">
              <label className={labelCls}>Wash Care</label>
              <textarea
                disabled={isSubmitting}
                value={productData.wash_care}
                onChange={(e) =>
                  setProductData((p) => ({ ...p, wash_care: e.target.value }))
                }
                className={inputCls + ' h-20 resize-none'}
                placeholder="e.g. Cold machine wash..."
              />
            </div>
            
            {/* SEO & Search Engine Optimization */}
            <div className="bg-brand-cream/10 border border-brand-cream-dark rounded-lg p-4 space-y-4 mt-4">
              <div className="flex items-center justify-between gap-2 border-b border-brand-cream-dark/60 pb-2.5">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-brand-brown shrink-0" />
                  <div>
                    <h5 className="text-[11px] font-bold text-brand-dark uppercase tracking-wider">
                      SEO &amp; Custom Product URL
                    </h5>
                    <p className="text-[9px] text-brand-dark/55 uppercase tracking-wider font-sans">
                      Optional fields powering clean URLs, Google search snippets &amp; sitemap.xml
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isSubmitting || !productData.title.trim()}
                  onClick={() => {
                    const generatedSlug = slugify(productData.title);
                    setSlugTouched(true);
                    setProductData((p) => ({
                      ...p,
                      slug: generatedSlug,
                      seo_title: p.seo_title || p.title.trim().slice(0, 60),
                      seo_description:
                        p.seo_description || p.description.trim().slice(0, 155),
                    }));
                  }}
                  className="px-2.5 py-1.5 bg-white border border-brand-cream-dark hover:border-brand-brown text-brand-dark text-[9px] font-bold uppercase tracking-wider rounded flex items-center gap-1 cursor-pointer disabled:opacity-40 shrink-0"
                >
                  <Sparkles className="w-3 h-3 text-brand-brown" />
                  <span>Auto-fill from Product</span>
                </button>
              </div>

              <div className="flex flex-col">
                <div className="flex items-center justify-between mb-1">
                  <label className={labelCls + ' mb-0'}>URL Slug</label>
                  <span className="text-[9px] text-brand-dark/50 font-mono">
                    {productData.slug
                      ? `/product/${slugify(productData.slug)}`
                      : 'Blank = uses UUID'}
                  </span>
                </div>
                <div className="flex items-center border border-brand-cream-dark rounded bg-white overflow-hidden focus-within:border-brand-brown">
                  <span className="px-2.5 py-2 bg-brand-cream/25 border-r border-brand-cream-dark text-[10px] font-mono text-brand-dark/60 shrink-0 select-none">
                    /product/
                  </span>
                  <input
                    type="text"
                    disabled={isSubmitting}
                    value={productData.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setProductData((p) => ({
                        ...p,
                        slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-'),
                      }));
                    }}
                    onBlur={(e) => {
                      const cleaned = slugify(e.target.value);
                      if (cleaned !== e.target.value) {
                        setProductData((p) => ({ ...p, slug: cleaned }));
                      }
                    }}
                    className="px-3 py-2 text-xs bg-white outline-none font-mono w-full disabled:opacity-50"
                    placeholder="oversized-graphic-streetwear-tshirt"
                  />
                </div>
              </div>

              <div className="flex flex-col">
                <div className="flex items-center justify-between mb-1">
                  <label className={labelCls + ' mb-0'}>SEO Title</label>
                  <span
                    className={`text-[9px] font-mono font-bold ${
                      productData.seo_title.length > 60
                        ? 'text-amber-700'
                        : 'text-brand-dark/50'
                    }`}
                  >
                    {productData.seo_title.length} / 60 recommended
                  </span>
                </div>
                <input
                  type="text"
                  disabled={isSubmitting}
                  maxLength={120}
                  value={productData.seo_title}
                  onChange={(e) =>
                    setProductData((p) => ({ ...p, seo_title: e.target.value }))
                  }
                  className={inputCls}
                  placeholder={productData.title || 'e.g. Oversized Graphic Streetwear Tee'}
                />
              </div>

              <div className="flex flex-col">
                <div className="flex items-center justify-between mb-1">
                  <label className={labelCls + ' mb-0'}>SEO Meta Description</label>
                  <span
                    className={`text-[9px] font-mono font-bold ${
                      productData.seo_description.length > 160
                        ? 'text-amber-700'
                        : 'text-brand-dark/50'
                    }`}
                  >
                    {productData.seo_description.length} / 160 recommended
                  </span>
                </div>
                <textarea
                  disabled={isSubmitting}
                  maxLength={320}
                  value={productData.seo_description}
                  onChange={(e) =>
                    setProductData((p) => ({
                      ...p,
                      seo_description: e.target.value,
                    }))
                  }
                  className={inputCls + ' h-16 resize-none'}
                  placeholder="Concise summary for Google search results highlighting fabric GSM, fit, and style..."
                />
              </div>

              {/* Live Google Search Snippet Preview */}
              <div className="bg-white border border-brand-cream-dark/70 rounded p-3 space-y-1">
                <span className="text-[8.5px] font-bold uppercase tracking-widest text-brand-dark/45 block">
                  Live Google Search Preview
                </span>
                <p className="text-[11px] font-mono text-emerald-700 truncate">
                  https://www.attiz.in/product/
                  {slugify(productData.slug) || editingProduct?.id || 'product-slug'}
                </p>
                <p className="text-sm font-semibold text-[#1a0dab] leading-snug line-clamp-1">
                  {productData.seo_title.trim() || productData.title.trim() || 'Product Title'} | ATTIZ®
                </p>
                <p className="text-[11px] text-black/70 leading-relaxed line-clamp-2">
                  {productData.seo_description.trim() ||
                    productData.description.trim() ||
                    'Shop premium unisex streetwear and heavy-GSM apparel crafted in India at ATTIZ®.'}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-3 bg-brand-cream/15 p-4 border border-brand-cream-dark rounded-lg mt-4">
              <input
                type="checkbox"
                id="split_variants"
                disabled={isSubmitting}
                checked={productData.split_variants || false}
                onChange={(e) =>
                  setProductData((p) => ({ ...p, split_variants: e.target.checked }))
                }
                className="w-4 h-4 text-brand-brown focus:ring-brand-brown border-brand-cream-dark rounded cursor-pointer"
              />
              <div className="flex flex-col text-left">
                <label htmlFor="split_variants" className="text-xs font-bold text-brand-dark cursor-pointer uppercase tracking-wider">
                  List Colors Separately in Catalog
                </label>
                <span className="text-[9px] text-brand-dark/45 uppercase tracking-widest leading-relaxed mt-0.5 font-sans font-medium">
                  Display this product as multiple entries in the store grid, one for each color variant.
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Buttons footer */}
        <div className="flex items-center justify-between border-t border-brand-cream-dark pt-5">
          <div>
            {step > 1 && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setStep((prev) => prev - 1)}
                className="flex items-center space-x-1.5 px-5 py-2 border border-brand-cream-dark text-brand-dark hover:bg-brand-cream rounded text-[10px] font-bold tracking-widest uppercase transition-all cursor-pointer disabled:opacity-50"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}
          </div>
          <div className="flex space-x-3">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-5 py-2 border border-transparent text-brand-dark/50 hover:text-brand-brown rounded text-[10px] font-bold tracking-widest uppercase cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>

            {step < 4 ? (
              <button
                key="next-btn"
                type="button"
                onClick={() => setStep((prev) => prev + 1)}
                disabled={!isStepValid(step) || isSubmitting}
                className="flex items-center space-x-1.5 px-6 py-2.5 bg-brand-brown hover:bg-brand-brown-dark disabled:bg-brand-brown/40 text-white rounded text-[10px] font-bold tracking-widest uppercase transition-all cursor-pointer"
              >
                <span>Next Step</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                key="publish-btn"
                type="button"
                onClick={handleSubmit}
                disabled={
                  !isStepValid(1) ||
                  !isStepValid(2) ||
                  !isStepValid(3) ||
                  !isStepValid(4) ||
                  isSubmitting
                }
                className="px-6 py-2.5 bg-brand-brown hover:bg-brand-brown-dark disabled:bg-brand-brown/40 text-white rounded text-[10px] font-bold tracking-widest uppercase transition-all cursor-pointer shadow-xs flex items-center gap-1.5"
              >
                {editingProduct ? 'Update Product' : 'Publish Product'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Live Storefront card preview */}
      <ProductPreviewCard
        target={
          {
            title: productData.title,
            price: defaultPrice,
            discount: defaultDiscount,
            gst_rate: defaultGstRate,
            sizes: sizes.join(','),
            colors: colors.join(','),
            image: colorImages[colors[0]]?.[0] || mediaPool[0] || '',
            description: productData.description,
          } as any
        }
        activeCategoryId={selectedCategoryIds[0] || ''}
        categories={categories}
      />

      {/* central Assign Images Modal (Shopify style) */}
      {activeAssignColor && (
        <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4 bg-brand-dark/55 backdrop-blur-xs animate-fade-in">
          <div className="bg-white border border-brand-cream-dark rounded-xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-scale-up">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-brand-cream-dark bg-brand-cream/15 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="w-3.5 h-3.5 rounded-full border border-brand-cream-dark" style={{ backgroundColor: activeAssignColor.toLowerCase() }} />
                <span className="font-serif text-xs font-bold text-brand-dark uppercase tracking-wider">Assign Images to {activeAssignColor}</span>
              </div>
              <button type="button" onClick={() => setActiveAssignColor(null)} className="text-brand-dark hover:text-brand-brown p-1.5 rounded-full hover:bg-brand-cream/50 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <p className="text-[9.5px] text-brand-dark/45 uppercase tracking-wider font-semibold">Select the images from the media pool that correspond to the color "{activeAssignColor}". click to select/deselect.</p>
              {mediaPool.length > 0 ? (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                  {mediaPool.map((url, index) => {
                    const isSelected = (colorImages[activeAssignColor] || []).includes(url);
                    return (
                      <button
                        key={index}
                        type="button"
                        onClick={() => {
                          setColorImages((prev) => {
                            const current = prev[activeAssignColor] || [];
                            const next = current.includes(url)
                              ? current.filter((u) => u !== url)
                              : [...current, url];
                            return {
                              ...prev,
                              [activeAssignColor]: next,
                            };
                          });
                        }}
                        className={`relative aspect-3/4 bg-brand-cream border rounded-md overflow-hidden transition-all group cursor-pointer ${
                          isSelected ? 'border-brand-brown border-2 scale-[0.98] shadow-sm' : 'border-brand-cream-dark hover:border-brand-brown/40'
                        }`}
                      >
                        <SafeImage src={url} alt={`pool-img-${index}`} fill showHoverEffect={false} className="object-cover" sizes="120px" />
                        {isSelected && (
                          <div className="absolute top-2 right-2 bg-brand-brown text-white p-0.5 rounded-full z-10 border border-white">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-brand-brown/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-12 text-brand-dark/45 text-[10px] font-bold uppercase tracking-wider border border-dashed border-brand-cream-dark rounded-xl bg-brand-cream/5">
                  No images uploaded in the Media Gallery. Please go back to step 2.
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-4 border-t border-brand-cream-dark bg-brand-cream/15 flex justify-end">
              <button
                type="button"
                onClick={() => setActiveAssignColor(null)}
                className="px-6 py-2 bg-brand-brown hover:bg-brand-brown-dark text-white rounded text-[10px] font-bold tracking-widest uppercase transition-colors shadow-xs cursor-pointer font-sans"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Dynamic Save Loader Overlay */}
      {isSubmitting && (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-brand-dark/60 backdrop-blur-md animate-fade-in select-none">
          <div className="bg-white border border-brand-cream-dark p-8 sm:p-10 rounded-2xl shadow-2xl flex flex-col items-center max-w-sm w-full text-center space-y-6 animate-scale-up">
            {/* Spinner container */}
            <div className="relative w-16 h-16 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-4 border-brand-cream/50" />
              <div className="absolute inset-0 rounded-full border-4 border-brand-brown border-t-transparent animate-spin" />
              <Upload className="w-6 h-6 text-brand-brown animate-pulse" />
            </div>

            {/* Status updates */}
            <div className="space-y-1.5">
              <h4 className="font-serif text-xs font-bold text-brand-dark uppercase tracking-widest">Publishing Premium Garment</h4>
              <p className="font-sans text-[10px] font-bold text-brand-brown uppercase tracking-wider animate-pulse">
                {submitStatus}
              </p>
            </div>

            {/* Custom progress tracker bar */}
            <div className="w-full bg-brand-cream h-1.5 rounded-full overflow-hidden">
              <div
                className="h-full bg-brand-brown transition-all duration-500 ease-out"
                style={{
                  width:
                    submitStatus.includes('Validating') ? '25%' :
                    submitStatus.includes('Updating') || submitStatus.includes('Creating') ? '50%' :
                    submitStatus.includes('variations') ? '75%' : '95%'
                }}
              />
            </div>
            
            <p className="text-[8px] text-brand-dark/45 uppercase tracking-widest leading-normal">
              Please do not close this window or refresh the page while database synchronization is in progress.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
