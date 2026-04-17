import { orderRankField, orderRankOrdering } from '@sanity/orderable-document-list';
import { defineField, defineType } from 'sanity';

/**
 * Document type id is `contentBlock` (not `block`) — `block` is reserved for Portable Text.
 * Studio label is “Block”.
 */
export const contentBlockType = defineType({
  name: 'contentBlock',
  title: 'Block',
  type: 'document',
  orderings: [orderRankOrdering],
  fields: [
    orderRankField({ type: 'contentBlock' }),
    defineField({
      name: 'title',
      title: 'Title',
      type: 'string',
      description: 'Optional heading shown above the body',
    }),
    defineField({
      name: 'image',
      title: 'Image',
      type: 'image',
      description: 'Optional image',
      options: { hotspot: true },
      fields: [
        defineField({
          name: 'alt',
          type: 'string',
          title: 'Alternative text',
          description: 'Describe the image for accessibility',
        }),
        defineField({
          name: 'caption',
          type: 'string',
          title: 'Caption',
          description: 'Optional caption below the image',
        }),
        defineField({
          name: 'linkUrl',
          type: 'url',
          title: 'Link',
          description: 'Optional URL; shown as READ MORE on the right when set',
        }),
      ],
    }),
    defineField({
      name: 'text',
      title: 'Text',
      type: 'text',
      rows: 8,
      description: 'Body text',
      validation: (rule) => rule.required().error('Add some text'),
    }),
  ],
  preview: {
    select: { title: 'title', text: 'text' },
    prepare({
      title,
      text,
    }: {
      title?: string;
      text?: string;
    }) {
      const excerpt =
        text && text.length > 72 ? `${text.slice(0, 72)}…` : text ?? '';
      return {
        title: title?.trim() || excerpt || 'Block',
        subtitle: title?.trim() ? excerpt : undefined,
      };
    },
  },
});
