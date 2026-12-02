export default {
  '*.{ts,html}': ['eslint --fix', 'prettier --write'],
  '*.{scss,json,md,js,mjs}': 'prettier --write',
};
