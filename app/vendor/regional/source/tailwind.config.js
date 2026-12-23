/** @type {import('tailwindcss').Config} */
// Roles are filled in src/index.css from the Human Atlas themes.
const role = (name) => `rgb(var(--${name}) / <alpha-value>)`;
const sans = ['Jost', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'system-ui', 'Roboto', 'sans-serif'];
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    screens: { sm: '640px', md: '1000px', lg: '1250px', xl: '1420px', '2xl': '1620px' },
    extend: {
      colors: {
        atlas: {
          paper: role('bg'),
          canvasTop: role('tool'),
          canvasBot: role('tool'),
          panel: role('panel'),
          panelSoft: role('tool'),
          border: role('line'),
          ink: role('text'),
          muted: role('muted'),
          ochre: role('accent'),
          ochreLink: role('accent'),
          teal: role('accent'),
          pick: role('pick'),
          // Tissue colours name a structure, so they are the same in every theme.
          artery: '#C53644',
          vein: '#2F65AA',
          muscle: '#B05B5C',
          bone: '#DFD5C2',
          nerve: '#C98508',
        },
        amber: { 50: role('warn-bg'), 300: role('line'), 950: role('warn') },
        rose: { 50: role('bad-bg'), 300: role('line'), 950: role('bad') },
        teal: { 50: role('good-bg'), 300: role('line'), 950: role('good') },
      },
      borderRadius: { DEFAULT: '4px', sm: '3px', md: '4px', lg: '6px', xl: '10px' },
      fontFamily: { serif: sans, sans, mono: [sans.join(','), { fontFeatureSettings: '"tnum"' }] },
      fontSize: { xs: ['13px', '18px'], sm: ['14px', '20px'], base: ['16px', '22px'], xl: ['20px', '25px'] },
    },
  },
  plugins: [],
};
