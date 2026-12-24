import js from '@eslint/js'
import tsPlugin from '@typescript-eslint/eslint-plugin'
import { createNodeResolver, importX } from 'eslint-plugin-import-x'
import prettierRecommended from 'eslint-plugin-prettier/recommended'

export default [
  { ignores: ['dist/', '.prettierrc.cjs'] },
  js.configs.recommended,
  importX.flatConfigs.errors,
  importX.flatConfigs.warnings,
  importX.flatConfigs.typescript,
  ...tsPlugin.configs['flat/recommended'],
  prettierRecommended,
  {
    settings: {
      // The typescript preset needs an extra resolver package. The bundled one is enough here.
      'import-x/resolver': null,
      'import-x/resolver-next': [
        createNodeResolver({
          extensions: ['.ts', '.js'],
          extensionAlias: { '.js': ['.ts', '.js'] },
        }),
      ],
    },
    rules: {
      '@typescript-eslint/ban-ts-comment': 'off',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': 'off',
      'import-x/order': 'error',
      'import-x/no-unresolved': 'off',
    },
  },
]
