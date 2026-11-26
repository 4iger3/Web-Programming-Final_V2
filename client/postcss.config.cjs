module.exports = {
  plugins: [
    require('autoprefixer'),
    ...(process.env.NODE_ENV === 'production' || process.argv.includes('--config')
      ? [require('cssnano')({ preset: 'default' })]
      : [])
  ]
};
