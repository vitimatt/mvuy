import { defineField, defineType } from 'sanity';

export const paragraphType = defineType({
  name: 'paragraph',
  title: 'Paragraph',
  type: 'document',
  fields: [
    defineField({
      name: 'title',
      title: 'Label',
      type: 'string',
      description: 'Optional label to find this paragraph in the list',
    }),
    defineField({
      name: 'text',
      title: 'Text',
      type: 'text',
      rows: 8,
      description: 'Paragraph body — add or edit the text here',
      validation: (rule) => rule.required().error('Add some text'),
    }),
  ],
  preview: {
    select: { title: 'title', text: 'text' },
    prepare({ title, text }: { title?: string; text?: string }) {
      const excerpt =
        text && text.length > 72 ? `${text.slice(0, 72)}…` : text ?? '';
      return {
        title: title?.trim() || excerpt || 'Paragraph',
        subtitle: title?.trim() ? excerpt : undefined,
      };
    },
  },
});
