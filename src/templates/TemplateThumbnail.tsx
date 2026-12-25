import React from 'react';
import { type TemplateId } from './report';
import { templateImages } from './templatePreviews';

export function TemplateThumbnail({id}: {id: TemplateId}) {
  return <span className="template-thumbnail" aria-hidden="true">
    {templateImages[id].slice(0, 2).map((src, index) => <img key={src} src={src} alt="" width={953} height={1348} decoding="async"
      className={index === 0 ? 'thumbnail-cover' : 'thumbnail-page'}/>)}
  </span>;
}
