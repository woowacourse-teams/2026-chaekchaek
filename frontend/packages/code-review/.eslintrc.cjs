module.exports = {
  parserOptions: {
    project: './tsconfig.json',
    tsconfigRootDir: __dirname,
    // Use the scope definitions supported by the shared TypeScript parser.
    lib: ['esnext'],
  },
  rules: {
    'import/extensions': ['error', 'ignorePackages'],
  },
  overrides: [
    {
      files: ['.eslintrc.cjs'],
      extends: ['plugin:@typescript-eslint/disable-type-checked'],
    },
  ],
};
