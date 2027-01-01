import React, { useState } from 'react';
import {
  Compass,
  Download,
  Edit2,
  ExternalLink,
  FolderGit2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { HubCategoryOption, ProfResourceLink, ProfSubSection } from '../data/professionalHubData';
import type { ProjectReferenceLink } from '../types';
import { isSafeDataDocumentUrl, openOrDownloadResource, sanitizeExternalUrl } from '../lib/boxUtils';
import { BoxUploadButton } from './BoxUploadButton';
import { AttachmentLinksBar, MultiAttachmentsField } from './MultiAttachmentsField';

interface SubSectionTabsBarProps {
  subSections: ProfSubSection[];
  activeSubSectionId: string;
  primarySubSectionId: string;
  canEdit: boolean;
  getCount: (sub: ProfSubSection) => number;
  onSelect: (subId: string) => void;
  onAddSubSection: (sub: { label: string; icon: string }) => void;
  onEditSubSection: (subId: string, next: { label: string; icon: string }) => void;
  onDeleteSubSection: (sub: ProfSubSection) => void;
}

/**
 * Editable horizontal bar of sub-section tabs shared across Professional Development and Teaching hubs.
 */
export const SubSectionTabsBar: React.FC<SubSectionTabsBarProps> = ({
  subSections,
  activeSubSectionId,
  primarySubSectionId,
  canEdit,
  getCount,
  onSelect,
  onAddSubSection,
  onEditSubSection,
  onDeleteSubSection,
}) => {
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<ProfSubSection | null>(null);
  const [subLabel, setSubLabel] = useState('');
  const [subIcon, setSubIcon] = useState('📌');

  const openAddModal = () => {
    setEditingSub(null);
    setSubLabel('');
    setSubIcon('📌');
    setSubModalOpen(true);
  };

  const openEditModal = (sub: ProfSubSection) => {
    setEditingSub(sub);
    setSubLabel(sub.label);
    setSubIcon(sub.icon || '📌');
    setSubModalOpen(true);
  };

  const handleSaveSub = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLabel = subLabel.trim();
    if (!cleanLabel) return;
    const cleanIcon = subIcon.trim() || '📌';
    if (editingSub) {
      onEditSubSection(editingSub.id, { label: cleanLabel, icon: cleanIcon });
    } else {
      onAddSubSection({ label: cleanLabel, icon: cleanIcon });
    }
    setSubModalOpen(false);
    setEditingSub(null);
  };

  return (
    <>
      <div className="bg-white rounded-2xl border border-gray-200 px-5 py-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          {subSections.map(sub => {
            const count = getCount(sub);
            const active = activeSubSectionId === sub.id;
            return (
              <div key={sub.id} className="flex items-center">
                <button
                  type="button"
                  onClick={() => onSelect(sub.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    active
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-50 text-slate-700 border border-gray-200 hover:border-[#9E1B32] hover:text-[#9E1B32]'
                  }`}
                >
                  <span>{sub.icon}</span>
                  <span>{sub.label}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                      active ? 'bg-white/20 text-white' : 'bg-white text-gray-500 border border-gray-200'
                    }`}
                  >
                    {count}
                  </span>
                </button>
                {canEdit && (
                  <div className="flex items-center ml-0.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(sub)}
                      title={`Rename sub-section "${sub.label}"`}
                      className="p-1 text-gray-400 hover:text-blue-600 cursor-pointer"
                    >
                      <Edit2 className="w-3 h-3" />
                    </button>
                    {sub.id !== primarySubSectionId && (
                      <button
                        type="button"
                        onClick={() => onDeleteSubSection(sub)}
                        title={`Delete sub-section "${sub.label}"`}
                        className="p-1 text-gray-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {canEdit && (
            <button
              type="button"
              onClick={openAddModal}
              className="px-3 py-1.5 rounded-lg text-xs font-bold border border-dashed border-gray-300 text-gray-600 hover:border-[#9E1B32] hover:text-[#9E1B32] cursor-pointer flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Sub-Section</span>
            </button>
          )}
        </div>
      </div>

      {subModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-gray-100 overflow-hidden text-left">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-extrabold text-slate-900">
                {editingSub ? 'Edit Sub-Section' : 'Add New Sub-Section'}
              </h3>
              <button
                type="button"
                onClick={() => setSubModalOpen(false)}
                className="p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveSub} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Icon</label>
                  <input
                    type="text"
                    value={subIcon}
                    onChange={e => setSubIcon(e.target.value)}
                    placeholder="📌"
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-center focus:outline-none focus:border-[#9E1B32]"
                  />
                </div>
                <div className="col-span-3">
                  <label className="block font-bold text-gray-700 mb-1">Sub-Section Name *</label>
                  <input
                    required
                    type="text"
                    value={subLabel}
                    onChange={e => setSubLabel(e.target.value)}
                    placeholder="e.g., Useful Links, Databases, Lab Modules"
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:border-[#9E1B32]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setSubModalOpen(false)}
                  className="px-4 py-2 border border-gray-200 rounded-lg text-gray-600 font-bold hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#9E1B32] text-white rounded-lg font-bold hover:bg-red-800 cursor-pointer"
                >
                  {editingSub ? 'Save Changes' : 'Add Sub-Section'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

interface CategoryFilterBarProps {
  allLabel: string;
  totalCount: number;
  categories: Array<HubCategoryOption & { count?: number }>;
  activeCategoryKey: string;
  canEdit: boolean;
  allowEmptyCategories?: boolean;
  onSelect: (key: string) => void;
  onAddCategory: (cat: { label: string; icon: string }) => void;
  onEditCategory: (key: string, next: { label: string; icon: string }) => void;
  onDeleteCategory: (cat: HubCategoryOption) => void;
}

/**
 * Reusable category filter bar supporting add, rename, and delete category operations.
 */
export const CategoryFilterBar: React.FC<CategoryFilterBarProps> = ({
  allLabel,
  totalCount,
  categories,
  activeCategoryKey,
  canEdit,
  onSelect,
  onAddCategory,
  onEditCategory,
  onDeleteCategory,
}) => {
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<HubCategoryOption | null>(null);
  const [catLabel, setCatLabel] = useState('');
  const [catIcon, setCatIcon] = useState('📂');

  const openAddCat = () => {
    setEditingCat(null);
    setCatLabel('');
    setCatIcon('📂');
    setCatModalOpen(true);
  };

  const openEditCat = (cat: HubCategoryOption) => {
    setEditingCat(cat);
    setCatLabel(cat.label);
    setCatIcon(cat.icon || '📂');
    setCatModalOpen(true);
  };

  const handleSaveCat = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLabel = catLabel.trim();
    if (!cleanLabel) return;
    const cleanIcon = catIcon.trim() || '📂';
    if (editingCat) {
      onEditCategory(editingCat.key, { label: cleanLabel, icon: cleanIcon });
    } else {
      onAddCategory({ label: cleanLabel, icon: cleanIcon });
    }
    setCatModalOpen(false);
    setEditingCat(null);
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 pb-1.5 border-b border-gray-100">
        <button
          type="button"
          onClick={() => onSelect('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            activeCategoryKey === 'all'
              ? 'bg-[#9E1B32] text-white shadow-xs'
              : 'bg-white text-slate-700 border border-gray-200 hover:border-[#9E1B32]'
          }`}
        >
          {allLabel} ({totalCount})
        </button>

        {categories.map(cat => {
          const isActive = activeCategoryKey === cat.key;
          return (
            <div key={cat.key} className="inline-flex items-center">
              <button
                type="button"
                onClick={() => onSelect(cat.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1 ${
                  isActive
                    ? 'bg-[#9E1B32] text-white shadow-xs'
                    : 'bg-white text-slate-700 border border-gray-200 hover:border-[#9E1B32]'
                }`}
              >
                {cat.icon && <span>{cat.icon}</span>}
                <span>{cat.label}</span>
                {typeof cat.count === 'number' && (
                  <span className={`text-[10px] ${isActive ? 'text-white/80' : 'text-gray-400'}`}>
                    ({cat.count})
                  </span>
                )}
              </button>
              {canEdit && (
                <div className="inline-flex items-center ml-0.5">
                  <button
                    type="button"
                    onClick={() => openEditCat(cat)}
                    title={`Rename category "${cat.label}"`}
                    className="p-1 text-gray-400 hover:text-blue-600 cursor-pointer"
                  >
                    <Edit2 className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteCategory(cat)}
                    title={`Remove category "${cat.label}"`}
                    className="p-1 text-gray-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {canEdit && (
          <button
            type="button"
            onClick={openAddCat}
            className="px-2.5 py-1.5 rounded-lg text-xs font-bold border border-dashed border-emerald-400 text-emerald-700 hover:bg-emerald-50 cursor-pointer inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Category</span>
          </button>
        )}
      </div>

      {catModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-gray-100 overflow-hidden text-left">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-extrabold text-slate-900">
                {editingCat ? 'Rename Category' : 'Add Category'}
              </h3>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveCat} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Icon</label>
                  <input
                    type="text"
                    value={catIcon}
                    onChange={e => setCatIcon(e.target.value)}
                    placeholder="📂"
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-center focus:outline-none focus:border-[#9E1B32]"
                  />
                </div>
                <div className="col-span-3">
                  <label className="block font-bold text-gray-700 mb-1">Category Name *</label>
                  <input
                    required
                    type="text"
                    value={catLabel}
                    onChange={e => setCatLabel(e.target.value)}
                    placeholder="e.g., Remote Sensing & GIS, Satellite Portals"
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:border-[#9E1B32]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setCatModalOpen(false)}
                  className="px-4 py-2 border border-gray-200 rounded-lg text-gray-600 font-bold hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#9E1B32] text-white rounded-lg font-bold hover:bg-red-800 cursor-pointer"
                >
                  {editingCat ? 'Save Category' : 'Add Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

interface KnowledgeLinksSectionProps {
  subSection: ProfSubSection;
  resourceLinks: ProfResourceLink[];
  customCategories: string[];
  searchQuery: string;
  activeCategory: string;
  canEdit: boolean;
  onSelectCategory: (cat: string) => void;
  onAddCategory: (subSectionId: string, catName: string) => void;
  onRenameCategory: (subSectionId: string, oldName: string, newName: string) => void;
  onDeleteCategory: (subSectionId: string, catName: string) => void;
  onOpenLinkModal: (existing?: ProfResourceLink, defaultCategory?: string) => void;
  onDeleteLink: (id: string) => void;
}

/**
 * Renders category-wise grouped Useful Links, Databases, and Tool links with full category & item CRUD.
 */
export const KnowledgeLinksSection: React.FC<KnowledgeLinksSectionProps> = ({
  subSection,
  resourceLinks,
  customCategories,
  searchQuery,
  activeCategory,
  canEdit,
  onSelectCategory,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
  onOpenLinkModal,
  onDeleteLink,
}) => {
  const subLinks = resourceLinks.filter(l => l.subSectionId === subSection.id);
  const allCategoryNames = Array.from(
    new Set([
      ...customCategories,
      ...subLinks.map(l => l.category || 'General'),
    ])
  ).filter(Boolean);

  const q = searchQuery.toLowerCase().trim();
  const visibleLinks = subLinks.filter(l => {
    const matchesCat = activeCategory === 'all' || (l.category || 'General') === activeCategory;
    const matchesQ =
      !q ||
      l.title.toLowerCase().includes(q) ||
      l.description.toLowerCase().includes(q) ||
      l.category.toLowerCase().includes(q) ||
      (l.tags || []).some(t => t.toLowerCase().includes(q));
    return matchesCat && matchesQ;
  });

  const grouped: Record<string, ProfResourceLink[]> = {};
  if (!q && activeCategory !== 'all' && allCategoryNames.includes(activeCategory)) {
    grouped[activeCategory] = [];
  } else if (!q && activeCategory === 'all') {
    customCategories.forEach(c => {
      if (c) grouped[c] = [];
    });
  }
  visibleLinks.forEach(item => {
    const cat = item.category || 'General';
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push(item);
  });

  return (
    <div className="space-y-5">
      <CategoryFilterBar
        allLabel="All Categories"
        totalCount={subLinks.length}
        categories={allCategoryNames.map(name => ({
          key: name,
          label: name,
          count: subLinks.filter(l => (l.category || 'General') === name).length,
        }))}
        activeCategoryKey={activeCategory}
        canEdit={canEdit}
        onSelect={onSelectCategory}
        onAddCategory={({ label }) => {
          onAddCategory(subSection.id, label);
          onSelectCategory(label);
        }}
        onEditCategory={(oldName, { label }) => {
          onRenameCategory(subSection.id, oldName, label);
          if (activeCategory === oldName) onSelectCategory(label);
        }}
        onDeleteCategory={cat => {
          onDeleteCategory(subSection.id, cat.label);
          if (activeCategory === cat.key) onSelectCategory('all');
        }}
      />

      {Object.keys(grouped).length === 0 ? (
        <div className="text-center py-12 bg-white rounded-2xl border border-gray-200 p-6">
          <Compass className="w-10 h-10 text-gray-300 mx-auto mb-2" />
          <p className="text-sm font-bold text-gray-700">No items in this category yet.</p>
          {canEdit && (
            <button
              type="button"
              onClick={() => onOpenLinkModal(undefined, activeCategory !== 'all' ? activeCategory : undefined)}
              className="mt-3 px-4 py-2 bg-[#9E1B32] text-white text-xs font-bold rounded-lg cursor-pointer"
            >
              + Add Link / Database
            </button>
          )}
        </div>
      ) : (
        Object.entries(grouped).map(([categoryName, items]) => (
          <div key={categoryName} className="space-y-2">
            <div className="flex items-center justify-between border-l-4 border-[#9E1B32] pl-2.5">
              <div className="flex items-center gap-2">
                <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#9E1B32]">
                  {categoryName}
                </h3>
                <span className="text-[11px] font-semibold text-gray-400">
                  ({items.length} resource{items.length !== 1 ? 's' : ''})
                </span>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => onOpenLinkModal(undefined, categoryName)}
                  className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add to {categoryName}</span>
                </button>
              )}
            </div>

            {items.length === 0 ? (
              <div className="bg-white rounded-xl border border-dashed border-gray-200 px-4 py-5 text-center text-xs text-gray-400">
                No links or databases added under <strong>{categoryName}</strong> yet.
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100 overflow-hidden shadow-2xs">
                {items.map(item => {
                  const isLocal = Boolean(item.url && isSafeDataDocumentUrl(item.url));
                  const safeUrl = item.url ? sanitizeExternalUrl(item.url) : '';
                  const safeBox = item.boxUrl ? sanitizeExternalUrl(item.boxUrl) : '';
                  return (
                    <div
                      key={item.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
                    >
                      <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        {isLocal ? (
                          <button
                            type="button"
                            onClick={() => openOrDownloadResource(item.url, item.title)}
                            className="text-xs sm:text-sm font-extrabold text-[#9E1B32] hover:underline inline-flex items-center gap-1 cursor-pointer text-left"
                          >
                            <span>{item.title}</span>
                            <Download className="w-3 h-3 shrink-0" />
                          </button>
                        ) : safeUrl ? (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs sm:text-sm font-extrabold text-[#9E1B32] hover:underline inline-flex items-center gap-1"
                          >
                            <span>{item.title}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        ) : (
                          <span className="text-xs sm:text-sm font-extrabold text-slate-900">{item.title}</span>
                        )}
                        {safeBox && (
                          <a
                            href={safeBox}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100"
                          >
                            <FolderGit2 className="w-3 h-3" /> Box
                          </a>
                        )}
                        {item.description && (
                          <span className="text-[11px] text-gray-500 truncate max-w-xl">
                            — {item.description}
                          </span>
                        )}
                        {(item.tags || []).slice(0, 3).map(t => (
                          <span key={t} className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-slate-100 text-slate-600">
                            #{t}
                          </span>
                        ))}
                        {item.attachments && item.attachments.length > 0 && (
                          <div className="w-full pt-0.5">
                            <AttachmentLinksBar items={item.attachments} compact />
                          </div>
                        )}
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onOpenLinkModal(item)}
                            className="p-1 text-gray-400 hover:text-blue-600 cursor-pointer"
                            title="Edit link"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteLink(item.id)}
                            className="p-1 text-gray-400 hover:text-red-600 cursor-pointer"
                            title="Delete link"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
};

interface ResourceLinkModalProps {
  open: boolean;
  editingLink: ProfResourceLink | null;
  availableCategories: string[];
  linkTitle: string;
  linkCategory: string;
  linkDesc: string;
  linkUrl: string;
  linkBoxUrl: string;
  linkTags: string;
  linkAttachments?: ProjectReferenceLink[];
  onChangeTitle: (v: string) => void;
  onChangeCategory: (v: string) => void;
  onChangeDesc: (v: string) => void;
  onChangeUrl: (v: string) => void;
  onChangeBoxUrl: (v: string) => void;
  onChangeTags: (v: string) => void;
  onChangeAttachments?: (v: ProjectReferenceLink[]) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

/**
 * Shared Add/Edit Link & Database modal for both Professional Development and Teaching hubs.
 */
export const ResourceLinkModal: React.FC<ResourceLinkModalProps> = ({
  open,
  editingLink,
  availableCategories,
  linkTitle,
  linkCategory,
  linkDesc,
  linkUrl,
  linkBoxUrl,
  linkTags,
  linkAttachments = [],
  onChangeTitle,
  onChangeCategory,
  onChangeDesc,
  onChangeUrl,
  onChangeBoxUrl,
  onChangeTags,
  onChangeAttachments,
  onClose,
  onSubmit,
}) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-gray-100 overflow-hidden text-left">
        <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-slate-50 shrink-0">
          <h3 className="text-sm font-extrabold text-slate-900">
            {editingLink ? 'Edit Resource / Database Link' : 'Add Resource / Database Link'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={onSubmit} className="p-5 space-y-3.5 text-xs overflow-y-auto flex-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-gray-700 mb-1">Category *</label>
              <input
                required
                type="text"
                list="ersl-hub-link-categories"
                value={linkCategory}
                onChange={e => onChangeCategory(e.target.value)}
                placeholder="e.g., Hydrological Databases, Satellite Portals"
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:border-[#9E1B32]"
              />
              <datalist id="ersl-hub-link-categories">
                {availableCategories.map(cat => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block font-bold text-gray-700 mb-1">Title *</label>
              <input
                required
                type="text"
                value={linkTitle}
                onChange={e => onChangeTitle(e.target.value)}
                placeholder="e.g., NASA Earthdata Search"
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:border-[#9E1B32]"
              />
            </div>
          </div>
          {availableCategories.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold text-gray-400">Quick pick:</span>
              {availableCategories.map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onChangeCategory(cat)}
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border cursor-pointer ${
                    linkCategory === cat
                      ? 'bg-[#9E1B32] text-white border-[#9E1B32]'
                      : 'bg-slate-50 text-slate-600 border-gray-200 hover:border-[#9E1B32]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
          <div>
            <label className="block font-bold text-gray-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={linkDesc}
              onChange={e => onChangeDesc(e.target.value)}
              placeholder="Brief note on how researchers or students use this resource..."
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:border-[#9E1B32]"
            />
          </div>
          <div>
            <label className="block font-bold text-gray-700 mb-1">Primary URL or Uploaded File *</label>
            <input
              type="text"
              value={linkUrl.startsWith('data:') ? '' : linkUrl}
              onChange={e => onChangeUrl(e.target.value)}
              placeholder="https://... or upload a local file below"
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:border-[#9E1B32]"
            />
            <BoxUploadButton
              destination="general"
              label="Upload Local Document / Image"
              currentValue={linkUrl}
              onClear={() => onChangeUrl('')}
              onUploaded={url => onChangeUrl(url)}
            />
          </div>
          <div>
            <label className="block font-bold text-sky-800 mb-1">UA Box Folder / File Link (Optional)</label>
            <input
              type="text"
              value={linkBoxUrl}
              onChange={e => onChangeBoxUrl(e.target.value)}
              placeholder="https://ua.box.com/s/..."
              className="w-full px-3 py-2 border border-sky-200 rounded-lg focus:outline-none focus:border-sky-500"
            />
          </div>
          <div>
            <label className="block font-bold text-gray-700 mb-1">Tags (comma separated)</label>
            <input
              type="text"
              value={linkTags}
              onChange={e => onChangeTags(e.target.value)}
              placeholder="MODIS, USGS, Python, Datasets"
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:border-[#9E1B32]"
            />
          </div>
          {onChangeAttachments && (
            <MultiAttachmentsField
              items={linkAttachments}
              onChange={onChangeAttachments}
              heading="Additional Files & Links"
              helperText="Attach extra guides, templates, scripts, datasets, or related links alongside the primary resource."
              destination="general"
            />
          )}
          <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-200 rounded-lg text-gray-600 font-bold hover:bg-gray-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-[#9E1B32] text-white rounded-lg font-bold hover:bg-red-800 cursor-pointer"
            >
              Save to Cloud
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
