import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sun,
  Moon,
  CheckCircle2,
  Circle,
  Plus,
  Sparkles,
  ArrowRight,
  Check,
  ExternalLink,
} from 'lucide-react';
import { useStore } from '../store/useStore';
import { useRoutineSlots } from '../hooks/useRoutineSlots';
import { loadReferenceData } from '../lib/loadData';
import {
  getSlotRecommendations,
  recommendProducts,
  catalogProductToNewProduct,
} from '../lib/recommendProducts';
import { ProductVisual } from '../components/skincare/ProductVisual';
import {
  SunscreenGuidanceNotice,
  ClinicianPrescriberNotice,
} from '../components/safety/SafetyNotices';
import { ProductFormModal } from '../components/shelf/ProductFormModal';
import { CatalogProduct, Product } from '../types';

export const Routine: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'AM' | 'PM'>('AM');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const { slots, todayDate } = useRoutineSlots();
  const profile = useStore((state) => state.profile);
  const products = useStore((state) => state.products);
  const checkIns = useStore((state) => state.checkIns);
  const recordRoutineCheckIn = useStore((state) => state.recordRoutineCheckIn);
  const addProduct = useStore((state) => state.addProduct);

  const refData = useMemo(() => loadReferenceData(), []);
  const ingredientNameMap = useMemo(
    () => new Map(refData.ingredients.map((i) => [i.id, i.name])),
    [refData]
  );

  const goalSuggestions = useMemo(
    () =>
      recommendProducts(profile, products, refData, {
        excludeOnShelf: true,
        limit: 3,
      }),
    [profile, products, refData]
  );

  const todayRecord = checkIns[todayDate] || { am: false, pm: false };
  const isCompleted = activeTab === 'AM' ? todayRecord.am : todayRecord.pm;

  const currentSlots = slots[activeTab];

  const handleToggleComplete = () => {
    const routineKey = activeTab === 'AM' ? 'am' : 'pm';
    recordRoutineCheckIn(todayDate, routineKey, !isCompleted);
  };

  const handleSaveProduct = (prod: Omit<Product, 'id'>) => {
    addProduct(prod);
  };

  const handleAddRecommended = (catalogProd: CatalogProduct) => {
    addProduct(catalogProductToNewProduct(catalogProd, todayDate));
  };

  return (
    <div className="space-y-8 animate-fade-in max-w-4xl mx-auto">
      {/* Page Title & Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-cream-200">
        <div>
          <span className="text-xs uppercase tracking-widest text-rose-600 font-semibold flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Daily Application Order</span>
          </span>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-cocoa-900 mt-1">
            My Skincare Routine
          </h1>
        </div>

        {/* Routine Tabs */}
        <div className="flex items-center gap-1 p-1 rounded-full bg-cream-100 border border-cream-200">
          <button
            type="button"
            onClick={() => setActiveTab('AM')}
            className={`flex items-center gap-2 px-5 py-2 rounded-full text-xs font-semibold transition-all ${
              activeTab === 'AM'
                ? 'bg-rose-500 text-white shadow-sm'
                : 'text-cocoa-600 hover:text-cocoa-900'
            }`}
          >
            <Sun className="w-4 h-4" />
            <span>Morning (AM)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('PM')}
            className={`flex items-center gap-2 px-5 py-2 rounded-full text-xs font-semibold transition-all ${
              activeTab === 'PM'
                ? 'bg-lavender-700 text-white shadow-sm'
                : 'text-cocoa-600 hover:text-cocoa-900'
            }`}
          >
            <Moon className="w-4 h-4" />
            <span>Evening (PM)</span>
          </button>
        </div>
      </div>

      {/* Routine Status & Action Bar */}
      <div className="flex items-center justify-between p-4 rounded-3xl bg-cream-50 border border-cream-200">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-cocoa-700 shadow-2xs">
            {activeTab === 'AM' ? <Sun className="w-4 h-4 text-rose-500" /> : <Moon className="w-4 h-4 text-lavender-600" />}
          </div>
          <div>
            <h3 className="font-semibold text-sm text-cocoa-900">
              {activeTab === 'AM' ? 'Morning Routine Steps' : 'Evening Routine Steps'}
            </h3>
            <span className="text-xs text-cocoa-500">
              {currentSlots.length} sequenced application step(s)
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleComplete}
          className={`btn-primary text-xs px-4 py-2 ${
            isCompleted ? 'bg-sage-600 hover:bg-sage-700' : ''
          }`}
        >
          {isCompleted ? (
            <>
              <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
              <span>Routine Completed</span>
            </>
          ) : (
            <>
              <Circle className="w-4 h-4" />
              <span>Mark Routine Done</span>
            </>
          )}
        </button>
      </div>

      {/* Contextual Guidance Notices */}
      {activeTab === 'AM' && <SunscreenGuidanceNotice />}

      {/* Step by Step Timeline */}
      <div className="space-y-4">
        {currentSlots.map((item, idx) => {
          const isGap = item.isGap;
          const product = item.product;

          return (
            <div
              key={idx}
              className={`p-5 rounded-3xl border transition-all ${
                isGap
                  ? 'bg-cream-50/60 border-dashed border-cream-300'
                  : 'bg-card border-cream-200 shadow-soft hover:border-cream-300 hover:bg-cream-50'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  {/* Step Number Circle */}
                  <div className="w-8 h-8 rounded-full bg-cream-100 border border-cream-300 flex items-center justify-center font-bold text-xs text-cocoa-700 shrink-0 mt-0.5">
                    {idx + 1}
                  </div>

                  {/* Step Info */}
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="badge-cream text-xs uppercase font-semibold">
                        {item.slot}
                      </span>
                      {product?.directions?.source === 'clinician' && (
                        <ClinicianPrescriberNotice />
                      )}
                    </div>

                    <h4 className="font-editorial text-lg font-semibold text-cocoa-900">
                      {product ? product.name : `Missing ${item.slot}`}
                    </h4>

                    <p className="text-xs text-cocoa-500 leading-relaxed font-light">
                      {item.guidance}
                    </p>

                    {product && product.ingredients.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1.5">
                        {product.ingredients.map((ing) => (
                          <span
                            key={ing}
                            className="inline-block px-2 py-0.5 rounded-md bg-cream-100 text-[10px] text-cocoa-600"
                          >
                            {ingredientNameMap.get(ing) || ing}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Bottle/Image or Gap Add Action */}
                <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                  {product ? (
                    <ProductVisual
                      imageUrl={product.imageUrl}
                      name={product.name}
                      bottle={product.bottle}
                      color={product.color}
                      size="md"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsAddModalOpen(true)}
                      className="btn-outline text-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Custom {item.slot}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Contextual Actual Product Suggestions for Missing Slot */}
              {isGap && (
                <div className="mt-4 pt-3.5 border-t border-cream-200/80 space-y-2.5">
                  <span className="text-[11px] uppercase tracking-wider font-semibold text-rose-600 block">
                    Suggested {item.slot} options for your skin
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {getSlotRecommendations(item.slot, profile, products, refData, 2).map(
                      ({ catalogProduct, matchReasons }) => (
                        <div
                          key={catalogProduct.id}
                          className="p-3 rounded-2xl bg-white/90 border border-cream-200 flex items-center justify-between gap-3"
                        >
                          <ProductVisual
                            imageUrl={catalogProduct.imageUrl}
                            name={catalogProduct.name}
                            bottle={catalogProduct.bottle}
                            color={catalogProduct.color}
                            size="sm"
                          />
                          <div className="min-w-0 flex-1">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-cocoa-400 block">
                              {catalogProduct.brand} • {catalogProduct.retailer}
                            </span>
                            <a
                              href={catalogProduct.productUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold text-xs text-cocoa-900 hover:text-lavender-800 truncate inline-flex items-center gap-1 max-w-full"
                            >
                              <span className="truncate">{catalogProduct.name}</span>
                              <ExternalLink className="w-2.5 h-2.5 shrink-0 text-cocoa-400" />
                            </a>
                            {matchReasons[0] && (
                              <span className="inline-flex items-center gap-1 text-[10px] text-lavender-700 mt-0.5 block">
                                <Check className="w-2.5 h-2.5 inline mr-0.5" />
                                {matchReasons[0]}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleAddRecommended(catalogProduct)}
                            className="btn-primary text-[11px] px-3 py-1.5 shrink-0"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Add</span>
                          </button>
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Suggested Additions for Your Profile */}
      {goalSuggestions.length > 0 && (
        <div className="card-editorial p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-cream-100">
            <div>
              <span className="text-[11px] uppercase tracking-widest text-rose-600 font-semibold">
                Tailored To Your Profile
              </span>
              <h3 className="font-editorial text-xl font-semibold text-cocoa-900">
                Suggested Additions for Your Routine
              </h3>
            </div>
            <Link
              to="/shelf#suggested-products"
              className="inline-flex items-center gap-1 text-xs font-medium text-lavender-700 hover:text-lavender-900"
            >
              <span>Browse all suggested products</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {goalSuggestions.map(({ catalogProduct, matchReasons }) => (
              <div
                key={catalogProduct.id}
                className="p-4 rounded-2xl bg-white/85 border border-cream-200 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2.5">
                    <ProductVisual
                      imageUrl={catalogProduct.imageUrl}
                      name={catalogProduct.name}
                      bottle={catalogProduct.bottle}
                      color={catalogProduct.color}
                      size="md"
                    />
                    <span className="badge-cream text-[10px] capitalize">
                      {catalogProduct.type}
                    </span>
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-rose-600 block">
                    {catalogProduct.brand}
                  </span>
                  <h4 className="font-semibold text-xs sm:text-sm text-cocoa-900 leading-snug mt-0.5">
                    {catalogProduct.name}
                  </h4>
                  <p className="text-[11px] text-cocoa-500 mt-1 line-clamp-2 leading-relaxed">
                    {catalogProduct.summary}
                  </p>
                  {matchReasons[0] && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-lavender-700 bg-lavender-50 px-2 py-0.5 rounded-full border border-lavender-200 mt-2">
                      <Check className="w-2.5 h-2.5" />
                      {matchReasons[0]}
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => handleAddRecommended(catalogProduct)}
                    className="btn-outline w-full text-xs py-1.5 justify-center"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add to Shelf</span>
                  </button>
                  <a
                    href={catalogProduct.productUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-1 text-[10px] font-medium text-cocoa-500 hover:text-lavender-800"
                  >
                    <span>Verified on {catalogProduct.retailer}</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Product Modal */}
      <ProductFormModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSave={handleSaveProduct}
      />
    </div>
  );
};
