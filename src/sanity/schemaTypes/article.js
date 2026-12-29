const imageFields = [
  {
    name: 'name',
    title: 'Image Name / Caption',
    type: 'string',
    description:
      'Displays in the framed gray bar beneath the photo and sets the SEO image filename (e.g. Parliament of Ghana).',
  },
  {
    name: 'attribution',
    title: 'Photo Credit / Source',
    type: 'string',
    description: 'Optional credit shown on the right of the bar (e.g. GEOTREXX, Reuters, GNA).',
  },
  {
    name: 'alt',
    title: 'Alt Text (Optional SEO Override)',
    type: 'string',
    description:
      'Leave blank to use the Image Name automatically, or add a fuller description for Google Images.',
  },
];

const imageOptions = {
  hotspot: true,
  storeOriginalFilename: true,
  accept: 'image/*',
};

export default {
  name: 'article',
  title: 'Article',
  type: 'document',
  fields: [
    {
      name: 'title',
      title: 'Title',
      type: 'string',
      validation: (Rule) => Rule.required(),
    },
    {
      name: 'slug',
      title: 'Slug',
      type: 'slug',
      options: {
        source: 'title',
        maxLength: 96,
      },
      validation: (Rule) => Rule.required(),
    },
    {
      name: 'summary',
      title: 'Summary',
      type: 'text',
      description: 'Short snippet used for the article intro and social media links',
    },
    {
      name: 'author',
      title: 'Author',
      type: 'reference',
      to: [{ type: 'author' }],
    },
    {
      name: 'mainImage',
      title: 'Main Image',
      type: 'image',
      description: 'Featured article image. Add an Image Name for the framed caption bar and SEO URL.',
      options: imageOptions,
      fields: imageFields,
    },

    // --- MAIN SECTION ---
    {
      name: 'category',
      title: 'Main Section',
      type: 'string',
      options: {
        list: [
          { title: 'Ghana', value: 'ghana' },
          { title: 'Politics', value: 'politics' },
          { title: 'Business', value: 'business' },
          { title: 'Sports', value: 'sports' },
          { title: 'STEM', value: 'stem' },
          { title: 'Entertainment', value: 'entertainment' },
          { title: 'World', value: 'world' },
          { title: 'Opinion', value: 'opinion' },
        ],
        layout: 'dropdown',
      },
    },

    // --- DYNAMIC SUBSECTIONS ---
    {
      name: 'subGhana',
      title: 'Ghana Subsection',
      type: 'string',
      hidden: ({ document }) => document?.category !== 'ghana',
      options: {
        list: [
          { title: 'Ghana: Latest', value: 'latest' },
          { title: 'Ghana: Accra', value: 'accra' },
          { title: 'Ghana: Regions', value: 'regions' },
          { title: 'Ghana: Society', value: 'society' },
          { title: 'Ghana: Education', value: 'education' },
          { title: 'Ghana: Health', value: 'health' },
          { title: 'Ghana: Crime & Security', value: 'crime-security' },
        ],
      },
    },
    {
      name: 'subPolitics',
      title: 'Politics Subsection',
      type: 'string',
      hidden: ({ document }) => document?.category !== 'politics',
      options: {
        list: [
          { title: 'Politics: Ghana Politics', value: 'ghana-politics' },
          { title: 'Politics: Government', value: 'government' },
          { title: 'Politics: Parliament', value: 'parliament' },
          { title: 'Politics: Elections', value: 'elections' },
          { title: 'Politics: Political Analysis', value: 'political-analysis' },
        ],
      },
    },
    {
      name: 'subSports',
      title: 'Sports Subsection',
      type: 'string',
      hidden: ({ document }) => document?.category !== 'sports',
      options: {
        list: [
          { title: 'Sports: Football', value: 'football' },
          { title: 'Sports: Transfers', value: 'transfers' },
          { title: 'Sports: Basketball', value: 'basketball' },
          { title: 'Sports: Tennis', value: 'tennis' },
          { title: 'Sports: Boxing', value: 'boxing' },
          { title: 'Sports: Athletics', value: 'athletics' },
          { title: 'Sports: Motorsport', value: 'motorsport' },
        ],
      },
    },
    {
      name: 'subStem',
      title: 'STEM Subsection',
      type: 'string',
      hidden: ({ document }) => document?.category !== 'stem',
      options: {
        list: [
          { title: 'STEM: Science', value: 'science' },
          { title: 'STEM: Technology', value: 'technology' },
          { title: 'STEM: Engineering', value: 'engineering' },
          { title: 'STEM: Mathematics', value: 'mathematics' },
          { title: 'STEM: AI', value: 'ai' },
          { title: 'STEM: Innovation', value: 'innovation' },
          { title: 'STEM: Space', value: 'space' },
        ],
      },
    },
    {
      name: 'subEntertainment',
      title: 'Entertainment Subsection',
      type: 'string',
      hidden: ({ document }) => document?.category !== 'entertainment',
      options: {
        list: [
          { title: 'Entertainment: Music', value: 'music' },
          { title: 'Entertainment: Movies & TV', value: 'movies-tv' },
          { title: 'Entertainment: Celebrity', value: 'celebrity' },
          { title: 'Entertainment: Arts', value: 'arts' },
          { title: 'Entertainment: Lifestyle', value: 'lifestyle' },
        ],
      },
    },
    {
      name: 'subWorld',
      title: 'World Subsection',
      type: 'string',
      hidden: ({ document }) => document?.category !== 'world',
      options: {
        list: [
          { title: 'World: Africa', value: 'africa' },
          { title: 'World: Europe', value: 'europe' },
          { title: 'World: Americas', value: 'americas' },
          { title: 'World: Asia', value: 'asia' },
          { title: 'World: Middle East', value: 'middle-east' },
          { title: 'World: International', value: 'international' },
        ],
      },
    },
    {
      name: 'subOpinion',
      title: 'Opinion Subsection',
      type: 'string',
      hidden: ({ document }) => document?.category !== 'opinion',
      options: {
        list: [
          { title: 'Opinion: Editorial', value: 'editorial' },
          { title: 'Opinion: Analysis', value: 'analysis' },
          { title: 'Opinion: Commentary', value: 'commentary' },
          { title: 'Opinion: Columns', value: 'columns' },
        ],
      },
    },
    {
      name: 'subBusiness',
      title: 'Business Subsection',
      type: 'string',
      hidden: ({ document }) => document?.category !== 'business',
      options: {
        list: [
          { title: 'Business: Finance', value: 'finance' },
          { title: 'Business: Economy', value: 'economy' },
          { title: 'Business: Markets', value: 'markets' },
        ],
      },
    },

    {
      name: 'publishedAt',
      title: 'Published at',
      type: 'datetime',
    },
    {
      name: 'body',
      title: 'Body',
      type: 'array',
      of: [
        { type: 'block' },
        {
          type: 'image',
          title: 'Single Image',
          options: imageOptions,
          fields: imageFields,
          preview: {
            select: {
              title: 'name',
              subtitle: 'attribution',
              media: 'asset',
            },
            prepare({ title, subtitle, media }) {
              return {
                title: title || 'Unnamed Image (click to add name)',
                subtitle: subtitle ? `Photo: ${subtitle}` : 'Single article image',
                media,
              };
            },
          },
        },
        {
          name: 'imageGallery',
          title: 'Photo Gallery (Multiple Images)',
          type: 'object',
          fields: [
            {
              name: 'galleryTitle',
              title: 'Gallery Heading (Optional)',
              type: 'string',
              description: 'Optional label displayed above the photo grid.',
            },
            {
              name: 'layout',
              title: 'Display Layout',
              type: 'string',
              initialValue: 'grid-2',
              options: {
                list: [
                  { title: '2 Columns', value: 'grid-2' },
                  { title: '3 Columns', value: 'grid-3' },
                  { title: 'Stacked (Full Width)', value: 'stacked' },
                ],
                layout: 'radio',
                direction: 'horizontal',
              },
            },
            {
              name: 'images',
              title: 'Photos (Drag & Drop Multiple Files Here)',
              type: 'array',
              description:
                'Select multiple photos on your device and drop them directly into this box, then click each photo to type its name.',
              options: {
                layout: 'grid',
              },
              of: [
                {
                  type: 'image',
                  title: 'Photo',
                  options: imageOptions,
                  fields: imageFields,
                  preview: {
                    select: {
                      title: 'name',
                      subtitle: 'attribution',
                      media: 'asset',
                    },
                    prepare({ title, subtitle, media }) {
                      return {
                        title: title || 'Unnamed Photo',
                        subtitle: subtitle ? `Photo: ${subtitle}` : 'Click to add image name',
                        media,
                      };
                    },
                  },
                },
              ],
              validation: (Rule) => Rule.min(1).error('Add at least one image to the gallery.'),
            },
          ],
          preview: {
            select: {
              title: 'galleryTitle',
              layout: 'layout',
              images: 'images',
              firstImage: 'images.0',
            },
            prepare({ title, layout, images, firstImage }) {
              const list = Array.isArray(images) ? images : [];
              const count = list.length;
              const names = list.map((img) => img?.name).filter(Boolean);
              const layoutLabel =
                layout === 'grid-3' ? '3 Columns' : layout === 'stacked' ? 'Stacked' : '2 Columns';
              return {
                title: title || `Photo Gallery (${count} ${count === 1 ? 'image' : 'images'})`,
                subtitle: names.length
                  ? `${layoutLabel} | ${names.join(', ')}`
                  : `${layoutLabel} | Click photos to add names`,
                media: firstImage,
              };
            },
          },
        },
      ],
    },

    // --- LEGACY MIGRATION FIELDS ---
    {
      name: 'content',
      title: 'Legacy Content',
      type: 'array',
      of: [{ type: 'block' }, { type: 'image' }],
      hidden: () => true,
    },
    {
      name: 'editorialCategory',
      title: 'Legacy Editorial Category',
      type: 'reference',
      to: [{ type: 'author' }],
      weak: true,
      hidden: () => true,
    },
    {
      name: 'oldHygraphCategory',
      title: 'Old Hygraph Category',
      type: 'string',
      hidden: () => true,
    },
  ],
};
