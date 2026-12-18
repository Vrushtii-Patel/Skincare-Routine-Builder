import { safeHttpUrl } from '../lib/safeUrl';
import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Clock,
  Sparkles,
  Layers,
  Check,
  AlertCircle,
  Wand2,
  ExternalLink,
} from 'lucide-react';
import { useStore } from '../store/useStore';
import { calculateProductExpiry } from '../lib/expiry';
import { loadReferenceData } from '../lib/loadData';
import {
  recommendProducts,
  getStarterKitRecommendations,
  catalogProductToNewProduct,
  SKIN_TYPE_LABELS,
} from '../lib/recommendProducts';
import { BottleIllustration } from '../components/skincare/SkincareIllustrations';
import { ProductVisual } from '../components/skincare/ProductVisual';
import { ProductFormModal } from '../components/shelf/ProductFormModal';
import { Modal } from '../components/ui/Modal';
import {
  PatchTestGuidanceNotice,
  RetinoidPregnancyAdvisory,
} from '../components/safety/SafetyNotices';
import { CatalogProduct, Product, ProductType } from '../../src/types';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { useToday } from '../hooks/useToday';

const PRICE_LABELS: Record<CatalogProduct['priceTier'], string> = {
  budget: '$ Budget-friendly',
  mid: '$$ Mid-range',
  premium: '$$$ Premium',
};

export const Shelf: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const profile = useStore((state) => state.profile);
  const products = useStore((state) => state.products);
  const addProduct = useStore((state) => state.addProduct);
  const updateProduct = useStore((state) => state.updateProduct);
  const deleteProduct = useStore((state) => state.deleteProduct);
  const toggleArchiveProduct = useStore((state) => state.toggleArchiveProduct);
  const loadSampleData = useStore((state) => state.loadSampleData);
  const isGuest = useStore((state) => state.isGuest);
  const user = useStore((state) => state.user);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedExpiryFilter, setSelectedExpiryFilter] = useState<string>('all');
  const [recCategory, setRecCategory] = useState<ProductType | 'all'>('all');
  const [showAllRecs, setShowAllRecs] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSampleShelfModalOpen, setIsSampleShelfModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);

  const todayStr = useToday();
  const refData = useMemo(() => loadReferenceData(), []);
  const ingredientNameMap = useMemo(
    () => new Map(refData.ingredients.map((i) => [i.id, i.name])),
    [refData]
  );

  const recommendations = useMemo(
    () =>
      recommendProducts(profile, products, refData, {
        category: recCategory,
      }),
    [profile, products, refData, recCategory]
  );

  const visibleRecommendations = showAllRecs
    ? recommendations
    : recommendations.slice(0, 6);

  const handleAddRecommended = (catalogProd: CatalogProduct) => {
    addProduct(catalogProductToNewProduct(catalogProd, todayStr));
  };

  const handleBuildStarterShelf = () => {
    const starterPicks = getStarterKitRecommendations(profile, products, refData);
    starterPicks.forEach((rec) => {
      addProduct(catalogProductToNewProduct(rec.catalogProduct, todayStr));
    });
  };

  const handleLoadSampleShelf = () => {
    const state = useStore.getState();
    if (state.isGuest && !state.user) loadSampleData();
    setIsSampleShelfModalOpen(false);
  };

  const categories: { id: string; label: string }[] = [
    { id: 'all', label: 'All Items' },
    { id: 'cleanser', label: 'Cleansers' },
    { id: 'toner', label: 'Toners' },
    { id: 'serum', label: 'Serums' },
    { id: 'treatment', label: 'Treatments' },
    { id: 'exfoliant', label: 'Exfoliants' },
    { id: 'moisturizer', label: 'Moisturizers' },
    { id: 'sunscreen', label: 'Sunscreens' },
  ];

  const filteredProducts = useMemo(() => {
    return products.filter((prod) => {
      const matchesSearch =
        prod.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        prod.ingredients.some((ing) => ing.toLowerCase().includes(searchTerm.toLowerCase()));

      if (!matchesSearch) return false;

      if (selectedCategory !== 'all' && prod.type !== selectedCategory) {
        return false;
      }

      const expiry = calculateProductExpiry(prod, todayStr);
      if (selectedExpiryFilter === 'fresh' && expiry.status !== 'fresh') return false;
      if (selectedExpiryFilter === 'expiring-soon' && !expiry.isExpiringSoon) return false;
      if (selectedExpiryFilter === 'expired' && !expiry.isExpired) return false;

      return true;
    });
  }, [products, searchTerm, selectedCategory, selectedExpiryFilter, todayStr]);

  const handleEdit = (prod: Product) => {
    setEditingProduct(prod);
    setIsModalOpen(true);
  };

  useEffect(() => {
    const productId = searchParams.get('edit');
    if (!productId) return;
    const product = products.find((candidate) => candidate.id === productId);
    if (!product) return;

    handleEdit(product);
    const remainingParams = new URLSearchParams(searchParams);
    remainingParams.delete('edit');
    setSearchParams(remainingParams, { replace: true });
  }, [products, searchParams, setSearchParams]);

  const handleSaveProduct = (prodData: Omit<Product, 'id'>) => {
    if (editingProduct) {
      updateProduct(editingProduct.id, prodData);
      setEditingProduct(null);
    } else {
      addProduct(prodData);
    }
  };

  const handleDeleteConfirm = () => {
    if (deletingProductId) {
      deleteProduct(deletingProductId);
      setDeletingProductId(null);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in max-w-6xl mx-auto">
      {/* Header and Add Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-cream-200">
        <div>
          <span className="text-xs uppercase tracking-widest text-rose-700 font-semibold flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5" />
            <span>Product Collection & Shelf Life</span>
          </span>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-cocoa-900 mt-1">
            Skincare Shelf
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingProduct(null);
            setIsModalOpen(true);
          }}
          className="btn-primary text-xs self-start sm:self-center shadow-rose-glow"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Product</span>
        </button>
      </div>

      {/* Filter and Search Controls */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          {/* Search bar */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-cocoa-600" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search shelf by product name or ingredient..."
              className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-full border border-cream-200 bg-white/80 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-400 text-cocoa-900 placeholder:text-cocoa-600"
            />
          </div>

          {/* Expiry filter status */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            <span className="text-[11px] font-semibold text-cocoa-600 mr-1 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> Status:
            </span>
            {['all', 'fresh', 'expiring-soon', 'expired'].map((filterKey) => (
              <button
                key={filterKey}
                type="button"
                onClick={() => setSelectedExpiryFilter(filterKey)}
                className={`px-3 py-1 rounded-full whitespace-nowrap capitalize transition-all ${selectedExpiryFilter === filterKey
                  ? 'bg-cocoa-900 text-white font-medium shadow-2xs'
                  : 'bg-cream-100 text-cocoa-600 hover:bg-cream-200'
                  }`}
              >
                {filterKey.replace('-', ' ')}
              </button>
            ))}
          </div>
        </div>

        {/* Categories Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs no-scrollbar">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-1.5 rounded-full whitespace-nowrap transition-all ${selectedCategory === cat.id
                ? 'bg-rose-600 text-white font-medium shadow-2xs'
                : 'bg-cream-100 text-cocoa-600 hover:bg-cream-200'
                }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Product Shelf Grid or Empty State */}
      {filteredProducts.length === 0 ? (
        <div className="card-editorial p-10 sm:p-14 text-center space-y-4 max-w-md mx-auto">
          <div className="w-16 h-16 rounded-3xl bg-cream-100 flex items-center justify-center mx-auto text-cocoa-600">
            <BottleIllustration shape="dropper" color="#C496A1" size="lg" />
          </div>
          <div>
            <h3 className="font-editorial text-xl font-semibold text-cocoa-900">
              Your shelf is empty
            </h3>
            <p className="text-xs text-cocoa-600 mt-1 leading-relaxed">
              Add the skincare products you currently use to begin building your personalised routine and weekly calendar.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleBuildStarterShelf}
              className="btn-primary text-xs w-full sm:w-auto"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Build Suggested Starter Shelf</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingProduct(null);
                setIsModalOpen(true);
              }}
              className="btn-outline text-xs w-full sm:w-auto text-cocoa-700"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Custom Product</span>
            </button>
            {isGuest && !user && (
              <button
                type="button"
                onClick={() => setIsSampleShelfModalOpen(true)}
                className="btn-ghost text-xs w-full sm:w-auto text-cocoa-600"
              >
                <Sparkles className="w-3.5 h-3.5 text-rose-500" />
                <span>Load Sample Shelf</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredProducts.map((prod) => {
            const expiry = calculateProductExpiry(prod, todayStr);
            const isRecentlyOpened =
              prod.openedOn &&
              differenceInCalendarDays(parseISO(todayStr), parseISO(prod.openedOn)) <= 14;

            const isRetinoid = prod.ingredients.some(
              (id) => id === 'retinol' || id === 'adapalene' || id === 'tretinoin' || id === 'tazarotene'
            );

            return (
              <div
                key={prod.id}
                className={`card-editorial p-5 flex flex-col justify-between transition-all relative ${prod.isArchived ? 'opacity-60 bg-cream-50' : 'card-hover'
                  }`}
              >
                <div className="space-y-4">
                  {/* Top Bar: Bottle/Image & Badges */}
                  <div className="flex items-start justify-between">
                    <ProductVisual
                      imageUrl={prod.imageUrl}
                      name={prod.name}
                      bottle={prod.bottle}
                      color={prod.color}
                      size="md"
                    />

                    <div className="flex flex-col items-end gap-1.5">
                      {/* Expiry Badge */}
                      <span
                        className={`text-[10px] px-2.5 py-0.5 rounded-full font-semibold border ${expiry.isExpired
                          ? 'bg-rose-100 text-rose-800 border-rose-300'
                          : expiry.isExpiringSoon
                            ? 'bg-cream-200 text-cocoa-900 border-cream-400'
                            : 'bg-sage-100 text-sage-900 border-sage-300'
                          }`}
                      >
                        {expiry.status === 'expired'
                          ? 'Expired'
                          : expiry.status === 'expiring-soon'
                            ? `${expiry.daysRemaining}d left`
                            : 'Fresh'}
                      </span>

                      <span className="badge-cream text-[10px] capitalize">
                        {prod.type}
                      </span>
                    </div>
                  </div>

                  {/* Name and Details */}
                  <div>
                    <h3 className="font-editorial text-lg font-semibold text-cocoa-900 leading-snug line-clamp-2">
                      {prod.name}
                    </h3>

                    <div className="flex items-center gap-2 text-[11px] text-cocoa-600 mt-1">
                      <span>Opened: {prod.openedOn || 'Not logged'}</span>
                      <span>•</span>
                      <span>PAO: {prod.monthsValid}M</span>
                    </div>
                  </div>

                  {/* Ingredients Chips */}
                  {prod.ingredients.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {prod.ingredients.map((ing) => (
                        <span
                          key={ing}
                          className="px-2 py-0.5 rounded-md bg-cream-100 text-[10px] font-medium text-cocoa-700"
                        >
                          {ingredientNameMap.get(ing) || ing}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Contextual Patch Test / Retinoid Notes */}
                  {isRecentlyOpened && <PatchTestGuidanceNotice />}
                  {isRetinoid && <RetinoidPregnancyAdvisory />}
                </div>

                {/* Card Actions Footer */}
                <div className="flex items-center justify-between pt-4 mt-4 border-t border-cream-100 text-xs">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleEdit(prod)}
                      className="p-1.5 rounded-full hover:bg-cream-100 text-cocoa-600 hover:text-cocoa-900 transition-colors"
                      aria-label="Edit product"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingProductId(prod.id)}
                      className="p-1.5 rounded-full hover:bg-rose-50 text-cocoa-600 hover:text-rose-700 transition-colors"
                      aria-label="Delete product"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    {safeHttpUrl(prod.productUrl) && (
                      <a
                        href={safeHttpUrl(prod.productUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-lavender-700 hover:text-lavender-900"
                      >
                        <span>{prod.retailer || 'View Product'}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleArchiveProduct(prod.id)}
                      className="text-[11px] text-cocoa-600 hover:text-cocoa-800 underline"
                    >
                      {prod.isArchived ? 'Unarchive' : 'Archive'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Suggested Actual Products Section */}
      <section id="suggested-products" className="pt-6 border-t border-cream-200 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="text-xs uppercase tracking-widest text-rose-700 font-semibold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Personalized Real-World Picks</span>
            </span>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-cocoa-900 mt-1">
              Suggested Products for Your Skin
            </h2>
            <p className="text-xs sm:text-sm text-cocoa-600 mt-1 leading-relaxed">
              Curated OTC options matched to your skin profile, sensitivity, and avoided ingredients.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {profile.skinType && (
              <span className="badge-cream text-[11px] font-medium">
                {SKIN_TYPE_LABELS[profile.skinType]}
              </span>
            )}
            {profile.sensitive && (
              <span className="badge-lavender text-[11px] font-medium">
                {profile.skinReactivity === 'easily' ? 'Ultra-gentle filter' : 'Gentle filter'}
              </span>
            )}
            {profile.pregnancyOrNursing && (
              <span className="badge-rose text-[11px] font-medium">
                Pregnancy &amp; breastfeeding precautions on
              </span>
            )}
            {profile.excludedIngredients.length > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-cream-100 border border-cream-200 text-[11px] font-medium text-cocoa-700">
                Excludes {profile.excludedIngredients.length} ingredient{profile.excludedIngredients.length > 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>

        {/* Category Filter Tabs for Recommendations */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs no-scrollbar">
          {categories.map((cat) => (
            <button
              key={`rec-${cat.id}`}
              type="button"
              onClick={() => {
                setRecCategory(cat.id as ProductType | 'all');
                setShowAllRecs(false);
              }}
              className={`px-3.5 py-1.5 rounded-full whitespace-nowrap transition-all cursor-pointer ${recCategory === cat.id
                ? 'bg-lavender-700 text-white font-medium shadow-2xs'
                : 'bg-white/80 border border-cream-200 text-cocoa-600 hover:border-cream-300 hover:bg-cream-50'
                }`}
            >
              {cat.id === 'all' ? 'Top Picks' : cat.label}
            </button>
          ))}
        </div>

        {/* Recommendations Grid */}
        {recommendations.length === 0 ? (
          <div className="card-editorial p-6 text-center text-xs text-cocoa-600">
            No catalog products match all of your current exclusion filters in this category.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {visibleRecommendations.map(({ catalogProduct, matchReasons, isOnShelf, shelfConflicts }) => (
                <div
                  key={catalogProduct.id}
                  className={`card-editorial p-5 flex flex-col justify-between transition-all ${isOnShelf
                    ? 'bg-lavender-50/40 border-lavender-300/80'
                    : 'hover:border-cream-300 hover:bg-cream-50/40'
                    }`}
                >
                  <div className="space-y-3.5">
                    {/* Top Row */}
                    <div className="flex items-start justify-between gap-2">
                      <ProductVisual
                        imageUrl={catalogProduct.imageUrl}
                        name={catalogProduct.name}
                        bottle={catalogProduct.bottle}
                        color={catalogProduct.color}
                        size="lg"
                      />
                      <div className="flex flex-col items-end gap-1">
                        <span className="badge-cream text-[10px] capitalize">
                          {catalogProduct.type}
                        </span>
                        <span className="text-[10px] font-medium text-cocoa-600 px-2 py-0.5 rounded-full bg-cream-100/80 border border-cream-200">
                          {PRICE_LABELS[catalogProduct.priceTier]}
                        </span>
                      </div>
                    </div>

                    {/* Brand & Name */}
                    <div>
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-rose-700 block">
                        {catalogProduct.brand}
                      </span>
                      <h3 className="font-editorial text-lg font-semibold text-cocoa-900 leading-snug mt-0.5">
                        {catalogProduct.name}
                      </h3>
                      <p className="text-xs text-cocoa-600 mt-1.5 leading-relaxed">
                        {catalogProduct.summary}
                      </p>
                    </div>

                    {/* Key Ingredients */}
                    <div className="flex flex-wrap gap-1">
                      {catalogProduct.ingredients.map((ing) => (
                        <span
                          key={ing}
                          className="px-2 py-0.5 rounded-md bg-cream-100 text-[10px] font-medium text-cocoa-700"
                        >
                          {ingredientNameMap.get(ing) || ing}
                        </span>
                      ))}
                    </div>

                    {/* Match Reasons */}
                    {matchReasons.length > 0 && (
                      <div className="pt-2 border-t border-cream-100 flex flex-wrap gap-1.5">
                        {matchReasons.map((reason) => (
                          <span
                            key={reason}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-lavender-50 border border-lavender-200/80 text-[10px] font-medium text-lavender-800"
                          >
                            <Check className="w-2.5 h-2.5 text-lavender-700" />
                            {reason}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Shelf Compatibility Tip */}
                    {shelfConflicts.length > 0 && !isOnShelf && (
                      <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200/80 text-[11px] text-amber-900 flex items-start gap-1.5 leading-relaxed">
                        <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                        <span>
                          Pace separately from <strong>{shelfConflicts[0].productName}</strong> (alternate nights).
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Action Footer */}
                  <div className="pt-4 mt-4 border-t border-cream-100 space-y-2">
                    {isOnShelf ? (
                      <div className="w-full py-2 px-3 rounded-full bg-lavender-50 border border-lavender-300 text-lavender-800 text-xs font-semibold flex items-center justify-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-lavender-700 stroke-[2.5]" />
                        <span>On Your Shelf</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAddRecommended(catalogProduct)}
                        className="w-full btn-primary text-xs py-2 justify-center"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add to Shelf</span>
                      </button>
                    )}

                    <a
                      href={catalogProduct.productUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-1 text-[11px] font-medium text-cocoa-600 hover:text-lavender-800 transition-colors pt-0.5"
                    >
                      <span>Verified on {catalogProduct.retailer}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>

            {recommendations.length > 6 && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setShowAllRecs(!showAllRecs)}
                  className="btn-outline text-xs"
                >
                  {showAllRecs
                    ? 'Show Fewer Suggestions'
                    : `Show All ${recommendations.length} Matching Products`}
                </button>
              </div>
            )}
          </>
        )}

        <p className="text-[11px] text-cocoa-600 text-center pt-1">
          Suggestions are based on your quiz profile and excluded ingredients. Formulations can change—always check product packaging and patch-test new additions.
        </p>
      </section>

      {/* Product Add / Edit Modal */}
      <ProductFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveProduct}
        initialProduct={editingProduct}
      />

      {/* Delete Confirmation Dialog */}
      <Modal
        isOpen={Boolean(deletingProductId)}
        onClose={() => setDeletingProductId(null)}
        title="Remove Product"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-cocoa-600 leading-relaxed">
            Are you sure you want to remove this product from your shelf? This will also update any scheduled routines containing it.
          </p>
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDeletingProductId(null)}
              className="btn-ghost text-xs"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDeleteConfirm}
              className="btn-primary text-xs bg-rose-600 hover:bg-rose-700"
            >
              Yes, Remove
            </button>
          </div>
        </div>
      </Modal>

      {/* Sample Shelf Confirmation Dialog */}
      <Modal
        isOpen={isSampleShelfModalOpen && isGuest && !user}
        onClose={() => setIsSampleShelfModalOpen(false)}
        title="Replace Data with Sample Shelf"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-cocoa-600 leading-relaxed">
            This will replace your current profile, product shelf, and check-in history with the
            sample data. This action is only available in demo mode.
          </p>
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsSampleShelfModalOpen(false)}
              className="btn-ghost text-xs"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleLoadSampleShelf}
              className="btn-primary text-xs"
            >
              Replace with Sample Shelf
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};