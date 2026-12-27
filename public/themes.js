export const defaultAmbientIntensity = 37;

export const appearanceDefaults = {
  theme:'classic',
  classicAmbient:false, materialAmbient:true, materialColor:'#a99cf5'
};

export const themes = [
  {id:'classic', name:'Classic', description:'Charcoal and amber'},
  {id:'glass', name:'Glass', description:'Artwork-lit glass'},
  {id:'material', name:'Material', description:'Tonal surfaces · custom light'}
];

export function currentTheme(id) {
  if (id === 'velvet' || id === 'silver') return 'material';
  return themes.some(theme => theme.id === id) ? id : 'classic';
}

export function applyAppearance(settings) {
  const root = document.documentElement;
  const theme = currentTheme(settings.theme);
  const enabled = theme === 'glass' || settings[theme+'Ambient'];
  const percent = Math.max(theme === 'glass' ? 1 : 0, settings[theme+'Intensity'] ?? defaultAmbientIntensity);
  root.dataset.theme = theme;
  root.dataset.ambient = enabled ? 'on' : 'off';
  root.style.setProperty('--ambient-strength', String(enabled ? percent / 100 : 0));
  root.style.setProperty('--material-color', settings.materialColor);
  return {theme, enabled, percent};
}

// Material uses the chosen tint. Classic and Glass can use the current artwork.
export function setAmbientLight(image, color = '#456484', highlight = '#7386a0') {
  const lamps = document.querySelectorAll('#ambient-light > i');
  const {theme, ambient} = document.documentElement.dataset;
  if (arguments.length === 0 || ambient !== 'on' || theme === 'material') {
    for (const lamp of lamps) lamp.classList.remove('lit');
    return;
  }
  const wash = 'linear-gradient(125deg,' + color + ',' + highlight + ')';
  const background = image ? 'url(' + JSON.stringify(image) + '), ' + wash : wash;
  const active = document.querySelector('#ambient-light > .lit');
  if (active?.dataset.source === background) return;
  const next = active === lamps[0] ? lamps[1] : lamps[0];
  next.style.backgroundImage = background;
  next.dataset.source = background;
  active?.classList.remove('lit');
  next.classList.add('lit');
}
