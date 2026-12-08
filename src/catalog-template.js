import products from './catalog-products.json' with { type: 'json' };

const categories = {
  chips: {
    page: 'chips.html', name: 'Чипсы', size: '120 г', benefit: 'Рифлёные картофельные чипсы',
    photo: 'products/chips-pickles.webp', compactPhoto: 'catalog/chips.webp',
  },
  energy: {
    page: 'catalog.html', name: 'Энергетики', size: '450 мл', benefit: 'Тонизирующий напиток для активного дня',
    photo: 'products/energy-berries.webp', compactPhoto: 'products/energy-compact.webp',
  },
  lemonades: {
    page: 'lemonades.html', name: 'Лимонады', size: '330 мл', benefit: 'Газированный лимонад',
    photo: 'catalog/lemonades-overlay.webp',
  },
};

const asset = './src/assets';
const productArt = asset + '/catalog/products';
const escape = text => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function productPanel(product, category, first) {
  const { id, tag, description, ingredients } = product;
  const name = escape(product.name);
  const loading = first ? 'fetchpriority="high"' : 'loading="lazy"';
  return `
    <article class="catalog-product" id="product-${id}" data-product="${id}" aria-labelledby="title-${id}" ${first ? '' : 'hidden'}>
      <img class="catalog-backdrop" src="${productArt}/${id}-bg.svg" alt="" ${loading} />
      <div class="catalog-intro">
        ${tag ? `<p class="catalog-kicker">${escape(tag)}</p>` : ''}
        <h1 id="title-${id}">${name}</h1>
        <ul class="catalog-benefits">
          <li><img src="${asset}/catalog/bullet.svg" alt="" />Яркий вкус и насыщенный аромат</li>
          <li><img src="${asset}/catalog/bullet.svg" alt="" />${category.benefit}</li>
        </ul>
      </div>
      <div class="catalog-can">
        <img src="${productArt}/${id}.webp" alt="${category.name} Lit Energy «${name}»" width="1020" height="1110" ${loading} />
      </div>
      <div class="catalog-info">
        <div class="catalog-info-labels">
          <span class="catalog-volume">${category.size}</span>
          ${category === categories.energy ? '<span class="catalog-age">18+</span>' : ''}
        </div>
        <h2>${escape(description)}</h2>
        ${ingredients ? `<details>
          <summary><span data-roll>Состав</span><img src="${asset}/catalog/arrow.svg" alt="" width="13" height="8" /></summary>
          <p>${escape(ingredients)}</p>
        </details>` : ''}
      </div>
    </article>`;
}

function flavorButton({ id, name }, index) {
  return `<button type="button" data-flavor="${id}" aria-label="${escape(name)}" aria-controls="product-${id}" aria-pressed="${index === 0}">
    <img src="${productArt}/${id}-thumb.webp" alt="" />
  </button>`;
}

function categoryLink(key) {
  const { page, name, photo, compactPhoto } = categories[key];
  return `<a class="catalog-category catalog-category--${key}" href="./${page}">
    <picture class="catalog-category-photo">
      ${compactPhoto ? `<source media="(max-width: 1023px)" srcset="${asset}/${compactPhoto}" />` : ''}
      <img class="catalog-category-layer" src="${asset}/${photo}" alt="" loading="lazy" />
    </picture>
    <span class="catalog-category-label"><span class="product-name"><span>${name}</span></span> <small>${products[key].length} вкусов</small></span>
  </a>`;
}

export function renderCatalog(page) {
  const key = Object.keys(categories).find(key => categories[key].page === page);
  const category = categories[key];
  const flavors = products[key];
  return `<section class="catalog-hero" id="${key}" data-dark-hero aria-label="${category.name} Lit Energy">
    ${flavors.map((p, index) => productPanel(p, category, index === 0)).join('')}
    <div class="catalog-picker">
      <div class="catalog-picker-list" role="group" aria-label="Выбор вкуса">
        ${flavors.map(flavorButton).join('')}
      </div>
      <span class="catalog-picker-track" aria-hidden="true"><span></span></span>
    </div>
    <p class="visually-hidden" role="status" data-flavor-status></p>
  </section>
  <section class="catalog-retailers" aria-labelledby="catalog-retail-title">
    <h2 id="catalog-retail-title">Найди меня:</h2>
    <!-- site-retail-networks -->
  </section>
  <section class="catalog-related" id="products" aria-labelledby="catalog-related-title">
    <h2 id="catalog-related-title" data-heading-fill><span class="fill-text">Не останавливайся</span> <span class="title-line"><span class="fill-text">на одном</span></span></h2>
    <div class="catalog-related-grid">${Object.keys(categories).filter(other => other !== key).map(categoryLink).join('')}</div>
  </section>`;
}
