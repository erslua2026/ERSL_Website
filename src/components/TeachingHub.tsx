import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  Download,
  Edit2,
  FolderGit2,
  GraduationCap,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { ProjectReferenceLink, TeachingMaterial, User as UserType } from '../types';
import { SubPageHeader, SubPageHeaderPassProps } from './SubPageHeader';
import { getCloudData, setCloudData } from '../lib/cloudStore';
import { supabase } from '../lib/supabase';
import { isSafeDataDocumentUrl, openOrDownloadResource, sanitizeExternalUrl } from '../lib/boxUtils';
import { BoxUploadButton } from './BoxUploadButton';
import {
  AttachmentLinksBar,
  cleanAttachmentList,
  MultiAttachmentsField,
} from './MultiAttachmentsField';
import {
  HubCategoryOption,
  initialTeachingCourseCategories,
  initialTeachingLinks,
  initialTeachingSubSections,
  ProfResourceLink,
  ProfSubSection,
} from '../data/professionalHubData';
import {
  CategoryFilterBar,
  KnowledgeLinksSection,
  ResourceLinkModal,
  SubSectionTabsBar,
} from './KnowledgeLinksSection';

interface TeachingHubProps extends SubPageHeaderPassProps {
  currentUser?: UserType | null;
  canEdit?: boolean;
  teachingList: TeachingMaterial[];
  onUpdateTeachingList: (nextList: TeachingMaterial[]) => void;
}

const inferCourseCategory = (item: TeachingMaterial): string => {
  if (item.category && item.category.trim()) return item.category.trim();
  const text = `${item.course || ''} ${item.title || ''} ${item.description || ''}`.toLowerCase();
  if (text.includes('syllabus') || text.includes('syllabi')) return 'Syllabi & Course Administration';
  if (text.includes('adcp') || text.includes('field') || text.includes('hydro')) return 'Hydrology & Field Methods';
  if (text.includes('geoai') || text.includes('python') || text.includes('deep learning')) return 'GeoAI & Spatial Programming';
  return 'Remote Sensing & GIS';
};

/**
 * Editable Teaching & Courses Hub providing category-wise courses, useful links, databases, and tools.
 */
export const TeachingHub: React.FC<TeachingHubProps> = ({
  currentUser,
  canEdit = false,
  teachingList,
  onUpdateTeachingList,
  headerOverride,
  accentColor = '#9E1B32',
  showSubheadings = true,
  canEditHeader = false,
  onSaveHeader,
}) => {
  const isAdmin = currentUser?.role === 'Admin';
  const isEditor = isAdmin || Boolean(canEdit);

  const [subSections, setSubSections] = useState<ProfSubSection[]>(() => {
    try {
      const saved = localStorage.getItem('ersl_teaching_subsections');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return initialTeachingSubSections;
  });

  const [resourceLinks, setResourceLinks] = useState<ProfResourceLink[]>(() => {
    try {
      const saved = localStorage.getItem('ersl_teaching_links');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return initialTeachingLinks;
  });

  const [categoriesBySub, setCategoriesBySub] = useState<Record<string, string[]>>(() => {
    try {
      const saved = localStorage.getItem('ersl_teaching_categories');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return {};
  });

  const [courseCategories, setCourseCategories] = useState<HubCategoryOption[]>(() => {
    try {
      const saved = localStorage.getItem('ersl_teaching_course_categories');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return initialTeachingCourseCategories;
  });

  const [activeSubSectionId, setActiveSubSectionId] = useState<string>('courses');
  const [activeCourseCategory, setActiveCourseCategory] = useState<string>('all');
  const [activeLinkCategory, setActiveLinkCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Course Material Add/Edit modal state
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<TeachingMaterial | null>(null);
  const [courseCode, setCourseCode] = useState('');
  const [courseCat, setCourseCat] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [courseDesc, setCourseDesc] = useState('');
  const [courseLink, setCourseLink] = useState('');
  const [courseBoxUrl, setCourseBoxUrl] = useState('');
  const [courseTags, setCourseTags] = useState('');
  const [courseAttachments, setCourseAttachments] = useState<ProjectReferenceLink[]>([]);

  // Useful Link / Database modal state
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [editingLink, setEditingLink] = useState<ProfResourceLink | null>(null);
  const [linkTitle, setLinkTitle] = useState('');
  const [linkCategory, setLinkCategory] = useState('');
  const [linkDesc, setLinkDesc] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkBoxUrl, setLinkBoxUrl] = useState('');
  const [linkTags, setLinkTags] = useState('');
  const [linkAttachments, setLinkAttachments] = useState<ProjectReferenceLink[]>([]);

  const lastLocalEditAtRef = useRef<number>(0);

  const mergeHubLists = <T extends { id: string }>(cloudList: T[] | undefined, localList: T[]): T[] => {
    if (!Array.isArray(cloudList) || cloudList.length === 0) return localList;
    const map = new Map<string, T>();
    cloudList.forEach(item => map.set(item.id, item));
    localList.forEach(item => {
      if (!map.has(item.id)) map.set(item.id, item);
    });
    return Array.from(map.values());
  };

  useEffect(() => {
    const refreshFromCloud = (force = false) => {
      if (!force && Date.now() - lastLocalEditAtRef.current < 4000) return;
      getCloudData<{
        subSections?: ProfSubSection[];
        links?: ProfResourceLink[];
        categoriesBySub?: Record<string, string[]>;
        courseCategories?: HubCategoryOption[];
      }>('ersl_teaching_hub').then(({ data }) => {
        if (!data) return;
        if (Array.isArray(data.subSections) && data.subSections.length > 0) {
          setSubSections(data.subSections);
          try { localStorage.setItem('ersl_teaching_subsections', JSON.stringify(data.subSections)); } catch {}
        }
        if (Array.isArray(data.links) && data.links.length > 0) {
          setResourceLinks(data.links);
          try { localStorage.setItem('ersl_teaching_links', JSON.stringify(data.links)); } catch {}
        }
        if (data.categoriesBySub && typeof data.categoriesBySub === 'object' && !Array.isArray(data.categoriesBySub)) {
          setCategoriesBySub(data.categoriesBySub);
          try { localStorage.setItem('ersl_teaching_categories', JSON.stringify(data.categoriesBySub)); } catch {}
        }
        if (Array.isArray(data.courseCategories) && data.courseCategories.length > 0) {
          setCourseCategories(data.courseCategories);
          try { localStorage.setItem('ersl_teaching_course_categories', JSON.stringify(data.courseCategories)); } catch {}
        }
      });
    };

    refreshFromCloud(true);
    const onFocus = () => refreshFromCloud(false);
    window.addEventListener('focus', onFocus);

    let channel: any = null;
    if (supabase) {
      channel = supabase
        .channel('ersl-teaching-hub-realtime')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'reservoir_matrix' },
          (payload: any) => {
            const changedId = payload?.new?.id || payload?.old?.id;
            if (changedId !== 'ersl_teaching_hub') return;
            refreshFromCloud(false);
          }
        )
        .subscribe();
    }

    return () => {
      window.removeEventListener('focus', onFocus);
      if (supabase && channel) supabase.removeChannel(channel);
    };
  }, []);

  const syncHubToCloud = async (
    nextSubSections: ProfSubSection[],
    nextLinks: ProfResourceLink[],
    nextCategoriesBySub: Record<string, string[]>,
    nextCourseCategories: HubCategoryOption[],
    options?: { deletedSubId?: string; deletedLinkId?: string; skipMerge?: boolean }
  ) => {
    lastLocalEditAtRef.current = Date.now();
    try {
      localStorage.setItem('ersl_teaching_subsections', JSON.stringify(nextSubSections));
      localStorage.setItem('ersl_teaching_links', JSON.stringify(nextLinks));
      localStorage.setItem('ersl_teaching_categories', JSON.stringify(nextCategoriesBySub));
      localStorage.setItem('ersl_teaching_course_categories', JSON.stringify(nextCourseCategories));
    } catch {}

    try {
      const { data: latestCloud } = await getCloudData<{
        subSections?: ProfSubSection[];
        links?: ProfResourceLink[];
      }>('ersl_teaching_hub');

      let finalSubs =
        options?.deletedSubId || options?.skipMerge
          ? nextSubSections
          : mergeHubLists(latestCloud?.subSections, nextSubSections);
      let finalLinks =
        options?.deletedLinkId || options?.skipMerge
          ? nextLinks
          : mergeHubLists(latestCloud?.links, nextLinks);

      if (options?.deletedSubId) finalSubs = finalSubs.filter(s => s.id !== options.deletedSubId);
      if (options?.deletedLinkId) finalLinks = finalLinks.filter(l => l.id !== options.deletedLinkId);

      await setCloudData(
        'ersl_teaching_hub',
        {
          subSections: finalSubs,
          links: finalLinks,
          categoriesBySub: nextCategoriesBySub,
          courseCategories: nextCourseCategories,
        },
        { updatedBy: currentUser?.name || currentUser?.email || 'Lab Member' }
      );
    } catch {}
  };

  // Course Categories combined cleanly with any category strings on items
  const allCourseCategories = useMemo(() => {
    const map = new Map<string, HubCategoryOption>();
    courseCategories.forEach(c => map.set(c.key, c));
    teachingList.forEach(item => {
      const catName = inferCourseCategory(item);
      if (!map.has(catName)) {
        map.set(catName, { key: catName, label: catName, icon: '📘' });
      }
    });
    return Array.from(map.values());
  }, [courseCategories, teachingList]);

  const handleAddCourseCategory = (cat: { label: string; icon: string }) => {
    const key = cat.label.trim();
    if (!key) return;
    if (allCourseCategories.some(c => c.key.toLowerCase() === key.toLowerCase())) {
      setActiveCourseCategory(key);
      return;
    }
    const next = [...allCourseCategories, { key, label: key, icon: cat.icon || '📘' }];
    setCourseCategories(next);
    setActiveCourseCategory(key);
    syncHubToCloud(subSections, resourceLinks, categoriesBySub, next, { skipMerge: true });
  };

  const handleEditCourseCategory = (oldKey: string, nextVal: { label: string; icon: string }) => {
    const newKey = nextVal.label.trim();
    if (!newKey) return;
    const nextCats = allCourseCategories.map(c =>
      c.key === oldKey ? { key: newKey, label: newKey, icon: nextVal.icon || c.icon || '📘' } : c
    );
    setCourseCategories(nextCats);
    if (oldKey !== newKey) {
      const updatedList = teachingList.map(item =>
        inferCourseCategory(item) === oldKey ? { ...item, category: newKey } : item
      );
      onUpdateTeachingList(updatedList);
      if (activeCourseCategory === oldKey) setActiveCourseCategory(newKey);
    }
    syncHubToCloud(subSections, resourceLinks, categoriesBySub, nextCats, { skipMerge: true });
  };

  const handleDeleteCourseCategory = (cat: HubCategoryOption) => {
    const count = teachingList.filter(item => inferCourseCategory(item) === cat.key).length;
    const msg =
      count > 0
        ? `Remove course category "${cat.label}"? Its ${count} course material(s) will be moved to "General Courses".`
        : `Remove course category "${cat.label}"?`;
    if (!confirm(msg)) return;
    const nextCats = allCourseCategories.filter(c => c.key !== cat.key);
    if (count > 0) {
      if (!nextCats.some(c => c.key === 'General Courses')) {
        nextCats.push({ key: 'General Courses', label: 'General Courses', icon: '📘' });
      }
      onUpdateTeachingList(
        teachingList.map(item =>
          inferCourseCategory(item) === cat.key ? { ...item, category: 'General Courses' } : item
        )
      );
    }
    setCourseCategories(nextCats);
    if (activeCourseCategory === cat.key) setActiveCourseCategory('all');
    syncHubToCloud(subSections, resourceLinks, categoriesBySub, nextCats, { skipMerge: true });
  };

  // Sub-section handlers
  const handleAddSubSection = ({ label, icon }: { label: string; icon: string }) => {
    const newSub: ProfSubSection = {
      id: `teach-sub-${Date.now()}`,
      label,
      icon,
      kind: 'links',
    };
    const next = [...subSections, newSub];
    setSubSections(next);
    setActiveSubSectionId(newSub.id);
    setActiveLinkCategory('all');
    syncHubToCloud(next, resourceLinks, categoriesBySub, courseCategories);
  };

  const handleEditSubSection = (subId: string, nextVal: { label: string; icon: string }) => {
    const next = subSections.map(s => (s.id === subId ? { ...s, label: nextVal.label, icon: nextVal.icon } : s));
    setSubSections(next);
    syncHubToCloud(next, resourceLinks, categoriesBySub, courseCategories, { skipMerge: true });
  };

  const handleDeleteSubSection = (sub: ProfSubSection) => {
    if (sub.id === 'courses') return;
    if (!confirm(`Delete sub-section "${sub.label}"?`)) return;
    const nextSubs = subSections.filter(s => s.id !== sub.id);
    const nextLinks = resourceLinks.filter(l => l.subSectionId !== sub.id);
    const nextCats = { ...categoriesBySub };
    delete nextCats[sub.id];
    setSubSections(nextSubs);
    setResourceLinks(nextLinks);
    setCategoriesBySub(nextCats);
    if (activeSubSectionId === sub.id) setActiveSubSectionId('courses');
    syncHubToCloud(nextSubs, nextLinks, nextCats, courseCategories, { deletedSubId: sub.id });
  };

  // Link Category handlers
  const handleAddLinkCategory = (subId: string, catName: string) => {
    const clean = catName.trim();
    if (!clean) return;
    const existing = categoriesBySub[subId] || [];
    if (existing.includes(clean)) return;
    const nextCats = { ...categoriesBySub, [subId]: [...existing, clean] };
    setCategoriesBySub(nextCats);
    syncHubToCloud(subSections, resourceLinks, nextCats, courseCategories, { skipMerge: true });
  };

  const handleRenameLinkCategory = (subId: string, oldName: string, newName: string) => {
    const cleanNew = newName.trim();
    if (!cleanNew || cleanNew === oldName) return;
    const prevList = categoriesBySub[subId] || [];
    const mergedList = Array.from(
      new Set([
        ...prevList.map(c => (c === oldName ? cleanNew : c)),
        cleanNew,
      ])
    ).filter(c => c !== oldName);
    const nextCats = { ...categoriesBySub, [subId]: mergedList };
    const nextLinks = resourceLinks.map(l =>
      l.subSectionId === subId && (l.category || 'General') === oldName
        ? { ...l, category: cleanNew }
        : l
    );
    setCategoriesBySub(nextCats);
    setResourceLinks(nextLinks);
    syncHubToCloud(subSections, nextLinks, nextCats, courseCategories, { skipMerge: true });
  };

  const handleDeleteLinkCategory = (subId: string, catName: string) => {
    const matching = resourceLinks.filter(
      l => l.subSectionId === subId && (l.category || 'General') === catName
    );
    const msg =
      matching.length > 0
        ? `Remove category "${catName}"? Its ${matching.length} resource(s) will be moved to "General".`
        : `Remove category "${catName}"?`;
    if (!confirm(msg)) return;
    const nextCats = {
      ...categoriesBySub,
      [subId]: (categoriesBySub[subId] || []).filter(c => c !== catName),
    };
    const nextLinks = resourceLinks.map(l =>
      l.subSectionId === subId && (l.category || 'General') === catName
        ? { ...l, category: 'General' }
        : l
    );
    setCategoriesBySub(nextCats);
    setResourceLinks(nextLinks);
    syncHubToCloud(subSections, nextLinks, nextCats, courseCategories, { skipMerge: true });
  };

  // Course Material modal handlers
  const openCourseModal = (existing?: TeachingMaterial, defaultCategory?: string) => {
    setEditingCourse(existing || null);
    setCourseCode(existing?.course || '');
    setCourseCat(
      existing
        ? inferCourseCategory(existing)
        : defaultCategory || allCourseCategories[0]?.key || 'Remote Sensing & GIS'
    );
    setCourseTitle(existing?.title || '');
    setCourseDesc(existing?.description || '');
    setCourseLink(existing?.link || '');
    setCourseBoxUrl(existing?.boxUrl || '');
    setCourseTags((existing?.tags || []).join(', '));
    setCourseAttachments(Array.isArray(existing?.attachments) ? existing.attachments : []);
    setCourseModalOpen(true);
  };

  const handleSaveCourseMaterial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseTitle.trim()) return;
    const cleanCat = courseCat.trim() || 'Remote Sensing & GIS';
    const cleanedAttachments = cleanAttachmentList(courseAttachments);
    const nextItem: TeachingMaterial = {
      id: editingCourse?.id || `teach-${Date.now()}`,
      title: courseTitle.trim(),
      course: courseCode.trim() || 'ERSL Course',
      category: cleanCat,
      description: courseDesc.trim(),
      link: courseLink.trim() || courseBoxUrl.trim() || cleanedAttachments[0]?.url || undefined,
      boxUrl: courseBoxUrl.trim() || undefined,
      tags: courseTags.split(',').map(t => t.trim()).filter(Boolean),
      attachments: cleanedAttachments.length > 0 ? cleanedAttachments : undefined,
      updatedAt: new Date().toISOString().split('T')[0],
    };

    const nextList = editingCourse
      ? teachingList.map(t => (t.id === editingCourse.id ? nextItem : t))
      : [nextItem, ...teachingList];
    onUpdateTeachingList(nextList);

    if (!allCourseCategories.some(c => c.key === cleanCat)) {
      const nextCats = [...allCourseCategories, { key: cleanCat, label: cleanCat, icon: '📘' }];
      setCourseCategories(nextCats);
      syncHubToCloud(subSections, resourceLinks, categoriesBySub, nextCats, { skipMerge: true });
    }

    setCourseModalOpen(false);
    setEditingCourse(null);
  };

  const handleDeleteCourseMaterial = (item: TeachingMaterial) => {
    if (!confirm(`Delete course material "${item.title}"?`)) return;
    onUpdateTeachingList(teachingList.filter(t => t.id !== item.id));
  };

  // Useful Links / Databases handlers
  const openLinkModal = (existing?: ProfResourceLink, defaultCategory?: string) => {
    setEditingLink(existing || null);
    setLinkTitle(existing?.title || '');
    setLinkCategory(
      existing?.category ||
        defaultCategory ||
        (activeLinkCategory !== 'all' ? activeLinkCategory : 'General')
    );
    setLinkDesc(existing?.description || '');
    setLinkUrl(existing?.url || '');
    setLinkBoxUrl(existing?.boxUrl || '');
    setLinkTags((existing?.tags || []).join(', '));
    setLinkAttachments(Array.isArray(existing?.attachments) ? existing.attachments : []);
    setLinkModalOpen(true);
  };

  const handleSaveResourceLink = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedAttachments = cleanAttachmentList(linkAttachments);
    if (!linkTitle.trim() || (!linkUrl.trim() && !linkBoxUrl.trim() && cleanedAttachments.length === 0)) return;
    const catName = linkCategory.trim() || 'General';
    const targetSubId = editingLink?.subSectionId || activeSubSectionId;
    const saved: ProfResourceLink = {
      id: editingLink?.id || `tl-${Date.now()}`,
      subSectionId: targetSubId,
      category: catName,
      title: linkTitle.trim(),
      description: linkDesc.trim(),
      url: linkUrl.trim() || linkBoxUrl.trim() || cleanedAttachments[0]?.url || '',
      boxUrl: linkBoxUrl.trim() || undefined,
      tags: linkTags.split(',').map(t => t.trim()).filter(Boolean),
      attachments: cleanedAttachments.length > 0 ? cleanedAttachments : undefined,
    };
    const nextLinks = editingLink
      ? resourceLinks.map(l => (l.id === editingLink.id ? saved : l))
      : [saved, ...resourceLinks];
    const existingSubCats = categoriesBySub[targetSubId] || [];
    const nextCats = existingSubCats.includes(catName)
      ? categoriesBySub
      : { ...categoriesBySub, [targetSubId]: [...existingSubCats, catName] };
    setResourceLinks(nextLinks);
    setCategoriesBySub(nextCats);
    syncHubToCloud(subSections, nextLinks, nextCats, courseCategories, {
      skipMerge: Boolean(editingLink),
    });
    setLinkModalOpen(false);
    setEditingLink(null);
  };

  const handleDeleteResourceLink = (id: string) => {
    if (!confirm('Delete this resource link?')) return;
    const nextLinks = resourceLinks.filter(l => l.id !== id);
    setResourceLinks(nextLinks);
    syncHubToCloud(subSections, nextLinks, categoriesBySub, courseCategories, { deletedLinkId: id });
  };

  const activeSubSection = subSections.find(s => s.id === activeSubSectionId) || subSections[0];
  const isCoursesTab = activeSubSection.id === 'courses' || activeSubSection.kind === 'courses';

  // Filter and group Courses by Category
  const groupedCourses = useMemo<Record<string, TeachingMaterial[]>>(() => {
    const q = searchQuery.toLowerCase().trim();
    const visible = teachingList.filter(item => {
      const cat = inferCourseCategory(item);
      const matchesCat = activeCourseCategory === 'all' || cat === activeCourseCategory;
      const matchesQ =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.course.toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (item.tags || []).some(t => t.toLowerCase().includes(q));
      return matchesCat && matchesQ;
    });

    const grouped: Record<string, TeachingMaterial[]> = {};
    if (!q && activeCourseCategory !== 'all') {
      grouped[activeCourseCategory] = [];
    } else if (!q && activeCourseCategory === 'all') {
      allCourseCategories.forEach(c => {
        grouped[c.key] = [];
      });
    }
    visible.forEach(item => {
      const cat = inferCourseCategory(item);
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(item);
    });
    return grouped;
  }, [teachingList, activeCourseCategory, searchQuery, allCourseCategories]);

  const activeSubCategories = Array.from(
    new Set([
      ...(categoriesBySub[activeSubSection.id] || []),
      ...resourceLinks
        .filter(l => l.subSectionId === activeSubSection.id)
        .map(l => l.category || 'General'),
    ])
  ).filter(Boolean);

  return (
    <div className="space-y-6 animate-in fade-in duration-300 text-left select-none">
      <SubPageHeader
        tabId="teaching"
        defaults={{
          badge: 'LAB MEMBER PORTAL · TEACHING & TRAINING',
          title: 'Teaching, Category-Wise Courses & Lab Databases',
          subtitle:
            'Course syllabi, category-organized teaching modules, educational links, satellite databases, and lab training resources.',
        }}
        override={headerOverride}
        accentColor={accentColor}
        showSubtitle={showSubheadings}
        canEdit={canEditHeader || isAdmin}
        onSave={onSaveHeader}
        actions={
          isEditor ? (
            isCoursesTab ? (
              <button
                type="button"
                onClick={() =>
                  openCourseModal(undefined, activeCourseCategory !== 'all' ? activeCourseCategory : undefined)
                }
                style={{ color: accentColor }}
                className="bg-white hover:bg-red-50 text-xs font-extrabold px-3.5 py-2 rounded-lg shadow-xs transition-all flex items-center space-x-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Course / Material</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openLinkModal()}
                style={{ color: accentColor }}
                className="bg-white hover:bg-red-50 text-xs font-extrabold px-3.5 py-2 rounded-lg shadow-xs transition-all flex items-center space-x-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Link / Database</span>
              </button>
            )
          ) : undefined
        }
      />

      {/* Editable Sub-Section Tabs Bar */}
      <SubSectionTabsBar
        subSections={subSections}
        activeSubSectionId={activeSubSection.id}
        primarySubSectionId="courses"
        canEdit={isEditor}
        getCount={sub =>
          sub.id === 'courses' || sub.kind === 'courses'
            ? teachingList.length
            : resourceLinks.filter(l => l.subSectionId === sub.id).length
        }
        onSelect={id => {
          setActiveSubSectionId(id);
          setActiveLinkCategory('all');
        }}
        onAddSubSection={handleAddSubSection}
        onEditSubSection={handleEditSubSection}
        onDeleteSubSection={handleDeleteSubSection}
      />

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder={
            isCoursesTab
              ? 'Search courses by title, course code (e.g. GY 404/504), category, or description...'
              : 'Filter useful links, databases, or tags in this sub-section...'
          }
          className="w-full text-xs pl-10 pr-8 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:border-[#9E1B32] shadow-2xs font-medium"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs font-bold cursor-pointer"
          >
            ✕
          </button>
        )}
      </div>

      {!isCoursesTab ? (
        <KnowledgeLinksSection
          subSection={activeSubSection}
          resourceLinks={resourceLinks}
          customCategories={categoriesBySub[activeSubSection.id] || []}
          searchQuery={searchQuery}
          activeCategory={activeLinkCategory}
          canEdit={isEditor}
          onSelectCategory={setActiveLinkCategory}
          onAddCategory={handleAddLinkCategory}
          onRenameCategory={handleRenameLinkCategory}
          onDeleteCategory={handleDeleteLinkCategory}
          onOpenLinkModal={openLinkModal}
          onDeleteLink={handleDeleteResourceLink}
        />
      ) : (
        <div className="space-y-5">
          {/* Course Category Filter & CRUD Bar */}
          <CategoryFilterBar
            allLabel="All Course Categories"
            totalCount={teachingList.length}
            categories={allCourseCategories.map(cat => ({
              ...cat,
              count: teachingList.filter(item => inferCourseCategory(item) === cat.key).length,
            }))}
            activeCategoryKey={activeCourseCategory}
            canEdit={isEditor}
            onSelect={setActiveCourseCategory}
            onAddCategory={handleAddCourseCategory}
            onEditCategory={handleEditCourseCategory}
            onDeleteCategory={handleDeleteCourseCategory}
          />

          {/* Category-Wise Courses Grid */}
          {Object.keys(groupedCourses).length === 0 ? (
            <div className="text-center py-12 bg-white rounded-2xl border border-gray-200 p-6">
              <GraduationCap className="w-10 h-10 text-gray-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-gray-700">No courses or materials match this filter.</p>
              {isEditor && (
                <button
                  type="button"
                  onClick={() => openCourseModal()}
                  className="mt-3 px-4 py-2 bg-[#9E1B32] text-white text-xs font-bold rounded-lg cursor-pointer"
                >
                  + Add Course / Material
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {(Object.entries(groupedCourses) as [string, TeachingMaterial[]][]).map(([categoryName, items]) => {
                const catMeta = allCourseCategories.find(c => c.key === categoryName);
                return (
                  <div key={categoryName} className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-l-4 border-[#9E1B32] pl-3">
                      <div className="flex items-center gap-2">
                        {catMeta?.icon && <span className="text-sm">{catMeta.icon}</span>}
                        <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#9E1B32]">
                          {categoryName}
                        </h3>
                        <span className="text-[11px] font-semibold text-gray-400">
                          ({items.length} course{items.length !== 1 ? 's' : ''})
                        </span>
                      </div>
                      {isEditor && (
                        <button
                          type="button"
                          onClick={() => openCourseModal(undefined, categoryName)}
                          className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add Course to {categoryName}</span>
                        </button>
                      )}
                    </div>

                    {items.length === 0 ? (
                      <div className="bg-white rounded-xl border border-dashed border-gray-200 px-4 py-5 text-center text-xs text-gray-400">
                        No courses added under <strong>{categoryName}</strong> yet.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-left">
                        {items.map(material => {
                          const safeBox = material.boxUrl ? sanitizeExternalUrl(material.boxUrl) : '';
                          return (
                            <div
                              key={material.id}
                              className="bg-white p-5 rounded-xl border border-gray-200 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow relative group"
                            >
                              {isEditor && (
                                <div className="absolute top-4 right-4 flex space-x-1.5 opacity-85 group-hover:opacity-100 transition-opacity">
                                  <button
                                    type="button"
                                    onClick={() => openCourseModal(material)}
                                    className="p-1 text-blue-600 hover:bg-blue-50 border border-gray-200 rounded cursor-pointer transition-colors"
                                    title="Edit Course Material"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteCourseMaterial(material)}
                                    className="p-1 text-red-500 hover:bg-red-50 border border-gray-200 rounded cursor-pointer transition-colors"
                                    title="Delete Course Material"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}

                              <div>
                                <div className="flex flex-wrap items-center gap-2 pr-16">
                                  <span className="bg-red-50 text-[#9E1B32] font-mono text-[10px] font-bold px-2 py-0.5 rounded border border-red-100">
                                    {material.course || 'ERSL Course'}
                                  </span>
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                                    {inferCourseCategory(material)}
                                  </span>
                                  <span className="text-gray-400 font-mono text-[9px]">
                                    Updated: {material.updatedAt}
                                  </span>
                                </div>

                                <h4 className="text-sm font-extrabold text-slate-800 mt-3">{material.title}</h4>
                                <p className="text-gray-500 text-xs mt-2 leading-relaxed text-justify">
                                  {material.description}
                                </p>

                                {material.tags && material.tags.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5 mt-3">
                                    {material.tags.map(t => (
                                      <span
                                        key={t}
                                        className="text-[9px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded"
                                      >
                                        #{t}
                                      </span>
                                    ))}
                                  </div>
                                )}
                                <div className="mt-2">
                                  <AttachmentLinksBar items={material.attachments} compact />
                                </div>
                              </div>

                              <div className="border-t border-gray-100 pt-3.5 mt-5 flex flex-wrap justify-between items-center gap-2">
                                <span className="text-[9px] font-bold text-[#9E1B32] uppercase tracking-wider">
                                  🔒 RESTRICTED INTERNAL
                                </span>
                                <div className="flex items-center gap-2">
                                  {safeBox && (
                                    <a
                                      href={safeBox}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100"
                                    >
                                      <FolderGit2 className="w-3 h-3" />
                                      <span>Box Folder</span>
                                    </a>
                                  )}
                                  {material.link && (
                                    isSafeDataDocumentUrl(material.link) ? (
                                      <button
                                        type="button"
                                        onClick={() => openOrDownloadResource(material.link, material.title)}
                                        className="bg-slate-900 hover:bg-[#9E1B32] text-white text-[10px] font-bold py-1.5 px-3.5 rounded flex items-center space-x-1 shadow-xs transition-all cursor-pointer"
                                      >
                                        <span>Download / Open Material</span>
                                        <Download className="w-3.5 h-3.5" />
                                      </button>
                                    ) : sanitizeExternalUrl(material.link) ? (
                                      <a
                                        href={sanitizeExternalUrl(material.link)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="bg-slate-900 hover:bg-[#9E1B32] text-white text-[10px] font-bold py-1.5 px-3.5 rounded flex items-center space-x-1 shadow-xs transition-all cursor-pointer"
                                      >
                                        <span>Access Material</span>
                                        <ChevronRight className="w-3.5 h-3.5" />
                                      </a>
                                    ) : null
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ADD / EDIT COURSE MATERIAL MODAL */}
      {courseModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col shadow-2xl border border-gray-100 overflow-hidden text-left">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-slate-50 shrink-0">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#9E1B32]" />
                <h3 className="text-sm font-extrabold text-slate-900">
                  {editingCourse ? 'Edit Course / Teaching Material' : 'Add Course / Teaching Material'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCourseModalOpen(false);
                  setEditingCourse(null);
                }}
                className="p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCourseMaterial} className="p-5 space-y-3.5 text-xs overflow-y-auto flex-1">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Course Category *</label>
                  <input
                    required
                    type="text"
                    list="ersl-teaching-course-cats"
                    value={courseCat}
                    onChange={e => setCourseCat(e.target.value)}
                    placeholder="e.g., Remote Sensing & GIS"
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:border-[#9E1B32]"
                  />
                  <datalist id="ersl-teaching-course-cats">
                    {allCourseCategories.map(c => (
                      <option key={c.key} value={c.label} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Course Code / Label *</label>
                  <input
                    required
                    type="text"
                    value={courseCode}
                    onChange={e => setCourseCode(e.target.value)}
                    placeholder="e.g., GY 404/504"
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:border-[#9E1B32]"
                  />
                </div>
              </div>

              {allCourseCategories.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold text-gray-400">Quick pick:</span>
                  {allCourseCategories.map(cat => (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() => setCourseCat(cat.label)}
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border cursor-pointer ${
                        courseCat === cat.label
                          ? 'bg-[#9E1B32] text-white border-[#9E1B32]'
                          : 'bg-slate-50 text-slate-600 border-gray-200 hover:border-[#9E1B32]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              )}

              <div>
                <label className="block font-bold text-gray-700 mb-1">Title *</label>
                <input
                  required
                  type="text"
                  value={courseTitle}
                  onChange={e => setCourseTitle(e.target.value)}
                  placeholder="e.g., Course Syllabus: GY 404/504 - Advanced GIS & Remote Sensing"
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:border-[#9E1B32]"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={courseDesc}
                  onChange={e => setCourseDesc(e.target.value)}
                  placeholder="Topics covered, lab software requirements, datasets used..."
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:border-[#9E1B32]"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Course Material URL or Local Upload</label>
                <input
                  type="text"
                  value={courseLink.startsWith('data:') ? '' : courseLink}
                  onChange={e => setCourseLink(e.target.value)}
                  placeholder="https://... or upload PDF / Slides / Notebook below"
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:border-[#9E1B32]"
                />
                <BoxUploadButton
                  destination="general"
                  label="Upload Syllabus / Lab File"
                  currentValue={courseLink}
                  onClear={() => setCourseLink('')}
                  onUploaded={url => setCourseLink(url)}
                />
              </div>

              <div>
                <label className="block font-bold text-sky-800 mb-1">UA Box Folder / Archive Link (Optional)</label>
                <input
                  type="text"
                  value={courseBoxUrl}
                  onChange={e => setCourseBoxUrl(e.target.value)}
                  placeholder="https://ua.box.com/s/..."
                  className="w-full px-3 py-2 border border-sky-200 rounded-lg focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Tags (comma separated)</label>
                <input
                  type="text"
                  value={courseTags}
                  onChange={e => setCourseTags(e.target.value)}
                  placeholder="Syllabus, SAR, GEE, QGIS"
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:border-[#9E1B32]"
                />
              </div>

              <MultiAttachmentsField
                items={courseAttachments}
                onChange={setCourseAttachments}
                heading="Additional Files & Links (Slides, Datasets, Code, Handouts)"
                helperText="Attach multiple course files (PDFs, notebooks, datasets, slides) and external links."
                destination="general"
              />

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => {
                    setCourseModalOpen(false);
                    setEditingCourse(null);
                  }}
                  className="px-4 py-2 border border-gray-200 rounded-lg text-gray-600 font-bold hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#9E1B32] text-white rounded-lg font-bold hover:bg-red-800 cursor-pointer"
                >
                  {editingCourse ? 'Update Course Material' : 'Save Course Material'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD / EDIT LINK & DATABASE MODAL */}
      <ResourceLinkModal
        open={linkModalOpen}
        editingLink={editingLink}
        availableCategories={activeSubCategories}
        linkTitle={linkTitle}
        linkCategory={linkCategory}
        linkDesc={linkDesc}
        linkUrl={linkUrl}
        linkBoxUrl={linkBoxUrl}
        linkTags={linkTags}
        linkAttachments={linkAttachments}
        onChangeTitle={setLinkTitle}
        onChangeCategory={setLinkCategory}
        onChangeDesc={setLinkDesc}
        onChangeUrl={setLinkUrl}
        onChangeBoxUrl={setLinkBoxUrl}
        onChangeTags={setLinkTags}
        onChangeAttachments={setLinkAttachments}
        onClose={() => {
          setLinkModalOpen(false);
          setEditingLink(null);
        }}
        onSubmit={handleSaveResourceLink}
      />
    </div>
  );
};
