import { orderableDocumentListDeskItem } from '@sanity/orderable-document-list';
import { visionTool } from '@sanity/vision';
import { defineConfig } from 'sanity';
import { structureTool } from 'sanity/structure';

import { dataset, projectId } from './sanity/env';
import { schemaTypes } from './sanity/schemaTypes';

export default defineConfig({
  name: 'default',
  title: 'MVUY CMS',
  basePath: '/studio',
  projectId,
  dataset,
  schema: {
    types: schemaTypes,
  },
  plugins: [
    structureTool({
      structure: (S, context) =>
        S.list()
          .title('Content')
          .items([
            S.listItem()
              .title('Site settings')
              .id('siteSettings')
              .child(
                S.document()
                  .schemaType('siteSettings')
                  .documentId('siteSettings'),
              ),
            S.divider(),
            orderableDocumentListDeskItem({
              type: 'contentBlock',
              title: 'Blocks',
              S,
              context,
            }),
            ...S.documentTypeListItems().filter(
              (item) =>
                item.getId() !== 'siteSettings' &&
                item.getId() !== 'contentBlock',
            ),
          ]),
    }),
    visionTool(),
  ],
});
