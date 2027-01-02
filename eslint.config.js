const js = require('@eslint/js');
const globals = require('globals');
const tseslint = require('typescript-eslint');

module.exports = tseslint.config(
    {
        ignores: [
            'node_modules/**',
            'out/**',
            'bin/**',
            'coverage/**',
            'examples/**',
            'docs/**',
            'images/**',
            'syntaxes/**'
        ]
    },
    {
        files: ['**/*.js'],
        ...js.configs.recommended,
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'commonjs',
            globals: {
                ...globals.node
            }
        }
    },
    ...tseslint.configs.recommended.map(config => ({
        ...config,
        files: ['**/*.ts']
    }))
);
