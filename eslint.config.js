// @ts-check
import antfu from '@antfu/eslint-config'

export default antfu(
  {
    type: 'lib',
    rules: { 'ts/explicit-function-return-type': 'off' },
    ignores: ['skills', 'src/catalog/*.json', '.audit'],
    pnpm: { catalogs: false },
  },
)
