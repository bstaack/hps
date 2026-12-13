import {defineConfig} from 'sanity'
import {structureTool} from 'sanity/structure'
import {schemaTypes} from './schemas/index.js'
import {structure} from './structure.js'

// Fill these in once the Sanity project exists (sanity.io/manage). The same values go in
// Netlify's environment variables SANITY_PROJECT_ID and SANITY_DATASET.
export const projectId = process.env.SANITY_STUDIO_PROJECT_ID || 'REPLACE_WITH_PROJECT_ID'
export const dataset = process.env.SANITY_STUDIO_DATASET || 'production'

export default defineConfig({
  name: 'default',
  title: 'Haley Staack - Readings',
  projectId,
  dataset,
  plugins: [structureTool({structure})],
  schema: {
    types: schemaTypes,
    // Settings is a single document, edited from the sidebar, so hide it from "Create new".
    templates: (templates) => templates.filter((t) => t.schemaType !== 'bookingSettings'),
  },
  document: {
    // No duplicating or deleting the settings document.
    actions: (actions, {schemaType}) =>
      schemaType === 'bookingSettings'
        ? actions.filter((a) => !['duplicate', 'delete', 'unpublish'].includes(a.action))
        : actions,
  },
})
