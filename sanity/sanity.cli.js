import {defineCliConfig} from 'sanity/cli'

export default defineCliConfig({
  api: {
    projectId: process.env.SANITY_STUDIO_PROJECT_ID || 'wmz0l5l0',
    dataset: process.env.SANITY_STUDIO_DATASET || 'production',
  },
  // Built into haleystaack.com/studio by netlify/build-studio.sh
  project: {
    basePath: '/studio',
  },
  // `npx sanity deploy` also publishes a copy to https://haleystaack.sanity.studio
  studioHost: 'haleystaack',
  deployment: {
    appId: 'wclyvba39d1w5zi89xrkqe64',
  },
})
