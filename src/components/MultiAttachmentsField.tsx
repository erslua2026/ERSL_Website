import React, { useState } from 'react';
import {
  BookOpen,
  Code2,
  Database,
  Download,
  ExternalLink,
  FileText,
  FolderGit2,
  Image as ImageIcon,
  Paperclip,
  Plus,
  Rocket,
  Trash2,
} from 'lucide-react';
import type { BoxFileDestination, BoxImageCategory } from '../lib/boxSync';
import type { ProjectReferenceLink } from '../types';
import {
  isBoxUrl,
  isSafeDataDocumentUrl,
  openOrDownloadResource,
  resolveReferenceUrl,
} from '../lib/boxUtils';
import { BoxUploadButton, BoxUploadEntityContext } from './BoxUploadButton';

export type AttachmentKind = NonNullable<ProjectReferenceLink['kind']>;

export const ATTACHMENT_KIND_META: Record<
  AttachmentKind,
  { label: string; icon: React.ReactNode; pillCls: string }
> = {
  paper: {
    label: 'Paper / DOI',
    icon: <BookOpen className="w-3 h-3 shrink-0" />,
    pillCls: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100',
  },
  dataset: {
    label: 'Dataset',
    icon: <Database className="w-3 h-3 shrink-0" />,
    pillCls: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100',
  },
  code: {
    label: 'Code / Model',
    icon: <Code2 className="w-3 h-3 shrink-0" />,
    pillCls: 'bg-purple-50 text-purple-800 border-purple-200 hover:bg-purple-100',
  },
  demo: {
    label: 'Live Result / App',
    icon: <Rocket className="w-3 h-3 shrink-0" />,
    pillCls: 'bg-rose-50 text-[#9E1B32] border-rose-200 hover:bg-rose-100',
  },
  box: {
    label: 'UA Box File / Folder',
    icon: <FolderGit2 className="w-3 h-3 shrink-0" />,
    pillCls: 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100',
  },
  file: {
    label: 'Document / File',
    icon: <FileText className="w-3 h-3 shrink-0" />,
    pillCls: 'bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200',
  },
  image: {
    label: 'Image / Figure',
    icon: <ImageIcon className="w-3 h-3 shrink-0" />,
    pillCls: 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100',
  },
  other: {
    label: 'Other Link',
    icon: <ExternalLink className="w-3 h-3 shrink-0" />,
    pillCls: 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200',
  },
};

export function inferAttachmentKind(fileNameOrLabel: string, url: string): AttachmentKind {
  const name = (fileNameOrLabel || '').toLowerCase();
  const href = (url || '').toLowerCase();
  if (
    href.startsWith('data:image/') ||
    /\.(png|jpe?g|webp|gif|svg|bmp|tiff?)$/.test(name)
  ) {
    return 'image';
  }
  if (
    /\.(py|r|ipynb|js|ts|tsx|sh|m|cpp|yml|yaml)$/.test(name) ||
    href.includes('github.com') ||
    href.includes('gitlab.com')
  ) {
    return 'code';
  }
  if (
    /\.(csv|tsv|xlsx?|nc|hdf5?|h5|tif|geojson|shp|gpkg|zip|parquet|zarr)$/.test(name)
  ) {
    return 'dataset';
  }
  if (
    href.includes('doi.org') ||
    name.endsWith('.pdf') ||
    name.endsWith('.doc') ||
    name.endsWith('.docx') ||
    name.endsWith('.ppt') ||
    name.endsWith('.pptx')
  ) {
    return name.endsWith('.pdf') || href.includes('doi.org') ? 'file' : 'file';
  }
  if (isBoxUrl(url)) return 'box';
  return 'other';
}

export function cleanAttachmentList(
  items: ProjectReferenceLink[]
): ProjectReferenceLink[] {
  return items
    .filter(item => item && item.url && item.url.trim())
    .map((item, idx) => ({
      id: item.id || `att-${Date.now()}-${idx}`,
      label: item.label.trim() || 'Attached Resource',
      url: item.url.trim(),
      kind: item.kind || 'other',
    }));
}

interface AttachmentLinksBarProps {
  items?: ProjectReferenceLink[];
  compact?: boolean;
}

/**
 * Uniform pill renderer for multiple files, documents, Box archives, datasets, code, and external links.
 */
export const AttachmentLinksBar: React.FC<AttachmentLinksBarProps> = ({
  items,
  compact = false,
}) => {
  if (!Array.isArray(items) || items.length === 0) return null;

  const rendered = items
    .map((att, idx) => {
      const raw = (att.url || '').trim();
      if (!raw) return null;
      const kind: AttachmentKind =
        att.kind && ATTACHMENT_KIND_META[att.kind] ? att.kind : 'other';
      const meta = ATTACHMENT_KIND_META[kind];
      const padCls = compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]';

      if (isSafeDataDocumentUrl(raw)) {
        return (
          <button
            key={att.id || idx}
            type="button"
            onClick={() => openOrDownloadResource(raw, att.label || 'attachment')}
            className={`inline-flex items-center gap-1 rounded-lg border font-bold transition-colors cursor-pointer ${padCls} ${meta.pillCls}`}
            title={`Open / Download: ${att.label || meta.label}`}
          >
            {meta.icon}
            <span className="truncate max-w-[200px]">{att.label || meta.label}</span>
            <Download className="w-2.5 h-2.5 shrink-0 opacity-75" />
          </button>
        );
      }

      const safe = resolveReferenceUrl(raw);
      if (!safe) return null;

      return (
        <a
          key={att.id || idx}
          href={safe}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex items-center gap-1 rounded-lg border font-bold transition-colors ${padCls} ${meta.pillCls}`}
          title={safe}
        >
          {meta.icon}
          <span className="truncate max-w-[200px]">{att.label || meta.label}</span>
          <ExternalLink className="w-2.5 h-2.5 shrink-0 opacity-75" />
        </a>
      );
    })
    .filter(Boolean);

  if (rendered.length === 0) return null;

  return <div className="flex flex-wrap gap-1.5 pt-1">{rendered}</div>;
};

interface MultiAttachmentsFieldProps {
  items: ProjectReferenceLink[];
  onChange: (nextItems: ProjectReferenceLink[]) => void;
  heading?: string;
  helperText?: string;
  destination?: Exclude<BoxFileDestination, `images/${BoxImageCategory}`>;
  entityContext?: BoxUploadEntityContext;
}

/**
 * Reusable editor section allowing users to attach multiple files (local upload, drag & drop,
 * clipboard paste, Box folder picker) AND multiple links of different kinds in one place.
 */
export const MultiAttachmentsField: React.FC<MultiAttachmentsFieldProps> = ({
  items,
  onChange,
  heading = 'Attached Files & Links (Upload Multiple Files or Add Links)',
  helperText = 'Attach any combination of files (PDFs, Word, Excel, code, datasets, images) and links (DOI papers, GitHub, Box folders, web apps).',
  destination = 'general',
  entityContext,
}) => {
  const [newKind, setNewKind] = useState<AttachmentKind>('paper');
  const [newLabel, setNewLabel] = useState('');
  const [newUrl, setNewUrl] = useState('');

  const handleAddLinkRow = () => {
    const cleanedUrl = newUrl.trim();
    if (!cleanedUrl) return;
    const label = newLabel.trim() || ATTACHMENT_KIND_META[newKind]?.label || 'Reference Link';
    onChange([
      ...items,
      {
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: newKind,
        label,
        url: cleanedUrl,
      },
    ]);
    setNewLabel('');
    setNewUrl('');
  };

  const handleUploadedFiles = (uploaded: Array<{ url: string; fileName: string }>) => {
    if (uploaded.length === 0) return;
    const created: ProjectReferenceLink[] = uploaded.map((file, idx) => ({
      id: `att-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      kind: inferAttachmentKind(file.fileName, file.url),
      label: file.fileName || 'Attached File',
      url: file.url,
    }));
    onChange([...items, ...created]);
  };

  return (
    <div className="bg-slate-50 border border-gray-200 rounded-xl p-3 space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-extrabold text-slate-800 inline-flex items-center gap-1.5">
          <Paperclip className="w-3.5 h-3.5 text-[#9E1B32]" />
          <span>{heading} ({items.length})</span>
        </span>
      </div>

      <p className="text-[10px] text-slate-500 leading-snug">{helperText}</p>

      {/* Multi-File Upload / Paste / Browse Box Folder */}
      <BoxUploadButton
        destination={destination}
        entityContext={entityContext}
        multiple
        label="Upload Files / Documents (Multi-Select)"
        onUploadedMany={handleUploadedFiles}
      />

      {/* Add External Link Row */}
      <div className="bg-white border border-gray-200 rounded-lg p-2 space-y-1.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
          Or Add External Link / DOI / GitHub / App / Box URL
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-center">
          <select
            value={newKind}
            onChange={e => setNewKind(e.target.value as AttachmentKind)}
            className="sm:col-span-3 p-1.5 border border-gray-300 rounded text-[11px] font-bold bg-slate-50"
          >
            {(Object.keys(ATTACHMENT_KIND_META) as AttachmentKind[]).map(k => (
              <option key={k} value={k}>
                {ATTACHMENT_KIND_META[k].label}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newLabel}
            onChange={e => setNewLabel(e.target.value)}
            placeholder="Label (e.g., Paper DOI, Dataset CSV)"
            className="sm:col-span-4 p-1.5 border border-gray-300 rounded text-[11px]"
          />
          <input
            type="text"
            value={newUrl}
            onChange={e => setNewUrl(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddLinkRow();
              }
            }}
            placeholder="https://... or 10.1016/..."
            className="sm:col-span-4 p-1.5 border border-gray-300 rounded text-[11px]"
          />
          <button
            type="button"
            disabled={!newUrl.trim()}
            onClick={handleAddLinkRow}
            className="sm:col-span-1 px-2 py-1.5 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-[11px] font-bold inline-flex items-center justify-center gap-0.5 cursor-pointer"
            title="Add link to attachments list"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Attached Files & Links List */}
      {items.length > 0 && (
        <div className="space-y-1.5">
          {items.map((item, idx) => {
            const isDataFile = isSafeDataDocumentUrl(item.url);
            return (
              <div
                key={item.id || idx}
                className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-center bg-white p-2 rounded-lg border border-gray-200"
              >
                <select
                  value={item.kind || 'other'}
                  onChange={e =>
                    onChange(
                      items.map((x, i) =>
                        i === idx ? { ...x, kind: e.target.value as AttachmentKind } : x
                      )
                    )
                  }
                  className="sm:col-span-3 p-1.5 border border-gray-300 rounded text-[11px] font-bold bg-slate-50"
                >
                  {(Object.keys(ATTACHMENT_KIND_META) as AttachmentKind[]).map(k => (
                    <option key={k} value={k}>
                      {ATTACHMENT_KIND_META[k].label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={item.label}
                  onChange={e =>
                    onChange(
                      items.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x))
                    )
                  }
                  placeholder="Attachment label"
                  className="sm:col-span-4 p-1.5 border border-gray-300 rounded text-[11px] font-semibold"
                />
                {isDataFile ? (
                  <button
                    type="button"
                    onClick={() => openOrDownloadResource(item.url, item.label || 'attachment')}
                    className="sm:col-span-4 px-2 py-1.5 border border-emerald-200 bg-emerald-50 text-emerald-800 rounded text-[10px] font-bold truncate text-left cursor-pointer"
                    title="Click to preview/download attached file"
                  >
                    Uploaded file ready (Click to open)
                  </button>
                ) : (
                  <input
                    type="text"
                    value={item.url}
                    onChange={e =>
                      onChange(
                        items.map((x, i) => (i === idx ? { ...x, url: e.target.value } : x))
                      )
                    }
                    placeholder="https://... or 10.1016/..."
                    className="sm:col-span-4 p-1.5 border border-gray-300 rounded text-[11px]"
                  />
                )}
                <button
                  type="button"
                  onClick={() => onChange(items.filter((_, i) => i !== idx))}
                  className="sm:col-span-1 p-1 text-red-500 hover:bg-red-50 rounded cursor-pointer flex justify-center"
                  title="Remove attachment"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
