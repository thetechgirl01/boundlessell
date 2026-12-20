import { getModuleCoverage } from './coverage.js'
import { worldBankAdapter } from './worldBankAdapter.js'
import type { ResearchModule } from './types.js'

export const researchModules: ResearchModule[] = [
  {
    key: 'market_size_growth',
    label: 'Market size and industry growth',
    description: 'General country-level economic context from the World Bank.',
    relevance: () => true,
    coverage: (context) => getModuleCoverage(context).find((item) => item.key === 'market_size_growth')!.status,
    run: worldBankAdapter.retrieve,
  },
]
