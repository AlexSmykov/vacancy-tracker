
module.exports = {
  singleQuote: true,
  printWidth: 100,
  endOfLine: 'auto',
  overrides: [
    {
      files: '*.html',
      options: {
        parser: 'angular',
      },
    },
  ],
};
