'use client';

import { useRef, useState, type CSSProperties } from 'react';
import { useT } from '@/lib/i18n/I18nProvider';
import { isBlank, SAMPLE_PHOTO, sampleDoc, TEMPLATE_GROUPS, TEMPLATES, withTemplate, type TemplateGroup, type TemplateInfo } from '@/lib/resume/model';
import type { ResumeDoc, TemplateId } from '@/lib/resume/types';
import { Thumbnail } from '../preview/Preview';
import { Icon } from '../ui/Icon';
import { Dialog } from '../ui/Overlay';

/** One-column vs two-column, and photo. Shown on every card so the trade-off is visible before choosing. */
export function TemplateTags({ info }: { info: TemplateInfo }) {
  const t = useT();
  return (
    <span className="template-tags">
      <span className={`template-tag${info.singleColumn ? '' : ' warn'}`} title={info.singleColumn ? undefined : t('design.columnsHint')}>
        <Icon name={info.singleColumn ? 'rows' : 'columns'} size={12} />
        {t(info.singleColumn ? 'design.oneColumn' : 'design.columns')}
      </span>
      {info.photo && <span className="template-tag"><Icon name="user" size={12} />{t('design.printsPhoto')}</span>}
      {!info.singleColumn && <span className="sr-only">. {t('design.columnsHint')}</span>}
    </span>
  );
}

/**
 * What a template would look like for this resume: the user's own text once
 * there is some (the example otherwise, with a drawn portrait for photo
 * templates), in the colour and typeface the switch would give it.
 */
export function previewFor(doc: ResumeDoc, id: TemplateId): ResumeDoc {
  const design = withTemplate(doc.design, id);
  if (!isBlank(doc)) return { ...doc, design };
  const sample = sampleDoc();
  const photo = TEMPLATES.find(x => x.id === id)?.photo ? SAMPLE_PHOTO : '';
  return { ...sample, profile: { ...sample.profile, photo }, design };
}

/**
 * Template cards with live previews. Previews use the user's own text once
 * there is some, so templates are compared on real content.
 */
export function TemplateGallery({ doc, onPick, filter = 'all' }: {
  doc: ResumeDoc;
  onPick: (id: TemplateId) => void;
  filter?: TemplateGroup | 'all';
}) {
  const t = useT();
  const items = TEMPLATES.filter(x => filter === 'all' || x.group === filter);
  return (
    <div className="template-grid" role="list">
      {items.map(x => {
        const current = doc.design.template === x.id;
        const preview = previewFor(doc, x.id);
        return (
          <div role="listitem" key={x.id}>
            <button type="button" className="template-card" aria-pressed={current} onClick={() => onPick(x.id)}>
              <span className="template-stage" style={{ '--tc-accent': preview.design.accent } as CSSProperties}>
                <Thumbnail doc={preview} />
              </span>
              <span className="template-name">
                {t(`templates.${x.id}.label`)}
                {current && <span className="template-current"><Icon name="check" size={12} strokeWidth={2.5} />{t('design.current')}</span>}
              </span>
              <span className="template-for">{t(`templates.${x.id}.use`)}</span>
              <TemplateTags info={x} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Template chooser, opened from the preview toolbar, the empty preview and
 * Design. Picking applies at once so the page behind updates; the first pick
 * sets an undo point, so one Undo returns to the template the user started with.
 */
export function TemplateDialog({ doc, onPick, onCheckpoint, onClose }: {
  doc: ResumeDoc;
  onPick: (id: TemplateId) => void;
  onCheckpoint: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const [filter, setFilter] = useState<TemplateGroup | 'all'>('all');
  const marked = useRef(false);
  const pick = (id: TemplateId) => {
    if (id === doc.design.template) return;
    if (!marked.current) { onCheckpoint(); marked.current = true; }
    onPick(id);
  };
  const current = TEMPLATES.find(x => x.id === doc.design.template);
  return (
    <Dialog
      wide
      title={t('design.pickerTitle')}
      onClose={onClose}
      footer={(
        <>
          {current && <span className="field-help template-foot-note">{t(`templates.${current.id}.label`)}: {t(`templates.${current.id}.note`)}</span>}
          <span className="spacer" />
          <button type="button" className="btn btn-primary" onClick={onClose}>{t('design.done')}</button>
        </>
      )}
    >
      <div className="template-filter segmented" role="group" aria-label={t('design.template')}>
        {(['all', ...TEMPLATE_GROUPS] as const).map(g => (
          <button key={g} type="button" aria-pressed={filter === g} onClick={() => setFilter(g)}>
            {g === 'all' ? t('design.all') : t(`design.groups.${g}`)}
          </button>
        ))}
      </div>
      <TemplateGallery doc={doc} onPick={pick} filter={filter} />
    </Dialog>
  );
}
