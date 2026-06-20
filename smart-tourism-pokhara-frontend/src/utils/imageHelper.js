/**
 * Image helper utility to resolve appropriate high-quality, distinct Unsplash photos
 * for Pokhara landmarks and generic categories if the default data is missing or uses placeholders.
 */

export const getImageForPlace = (name, category, customImageUrl) => {
  const normalized = name ? name.toLowerCase() : '';

  // 1. Specific Pokhara Attractions
  if (normalized.includes('phewa')) {
    return 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=600&q=80'; // Boats on Phewa
  }
  if (normalized.includes('begnas')) {
    return 'https://images.unsplash.com/photo-1578593139888-39622e2077ef?auto=format&fit=crop&w=600&q=80'; // Begnas Lake
  }
  if (normalized.includes('rupa')) {
    return 'https://images.unsplash.com/photo-1605649487212-47bdab064df7?auto=format&fit=crop&w=600&q=80'; // Rupa Lake / Hills
  }
  if (normalized.includes('sarangkot')) {
    return 'https://images.unsplash.com/photo-1582650625119-3a31f8fa2699?auto=format&fit=crop&w=600&q=80'; // Annapurna Sunrise
  }
  if (normalized.includes('peace pagoda') || normalized.includes('shanti stupa') || normalized.includes('peace stupa')) {
    return 'https://images.unsplash.com/photo-1526772662000-3f88f10405ff?auto=format&fit=crop&w=600&q=80'; // White pagoda
  }
  if (normalized.includes('devi\'s') || normalized.includes('devis') || normalized.includes('davis')) {
    return 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=600&q=80'; // Waterfall
  }
  if (normalized.includes('gupteshwor')) {
    return 'https://images.unsplash.com/photo-1555992336-03a23c7b20eb?auto=format&fit=crop&w=600&q=80'; // Cave interior
  }
  if (normalized.includes('shiva') || normalized.includes('pumdikot')) {
    return 'https://images.unsplash.com/photo-1609137144814-7fa156bc2294?auto=format&fit=crop&w=600&q=80'; // Shiva Statue
  }
  if (normalized.includes('tal barahi') || normalized.includes('barahi')) {
    return 'https://images.unsplash.com/photo-1588668214407-6ea9a6d8c26e?auto=format&fit=crop&w=600&q=80'; // Lake temple island
  }
  if (normalized.includes('bindhyabasini')) {
    return 'https://images.unsplash.com/photo-1602631985686-2bb0f303797e?auto=format&fit=crop&w=600&q=80'; // Pagoda temple
  }
  if (normalized.includes('mahendra cave')) {
    return 'https://images.unsplash.com/photo-1524143864455-7d52ccfbf2c2?auto=format&fit=crop&w=600&q=80'; // Stalactite cave path
  }
  if (normalized.includes('bat cave')) {
    return 'https://images.unsplash.com/photo-1506260408121-e35fcaf8053e?auto=format&fit=crop&w=600&q=80'; // Cave interior
  }
  if (normalized.includes('gorge') || normalized.includes('seti')) {
    return 'https://images.unsplash.com/photo-1610123598195-eea6b6be5cbe?auto=format&fit=crop&w=600&q=80'; // Canyon / Gorge
  }
  if (normalized.includes('museum') || normalized.includes('mountain museum')) {
    return 'https://images.unsplash.com/photo-1549880338-65ddcdfd017b?auto=format&fit=crop&w=600&q=80'; // Mountain range/peaks
  }

  // 2. Category Fallbacks
  if (category) {
    const catLower = category.toLowerCase();
    if (catLower.includes('lake')) {
      return 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=600&q=80';
    }
    if (catLower.includes('hotel')) {
      return 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=600&q=80'; // Premium hotel
    }
    if (catLower.includes('restaurant') || catLower.includes('cafe')) {
      return 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=600&q=80'; // Restaurant cozy dining
    }
    if (catLower.includes('trekking') || catLower.includes('trail') || catLower.includes('route') || catLower.includes('hike')) {
      return 'https://images.unsplash.com/photo-1501555088652-021faa106b9b?auto=format&fit=crop&w=600&q=80'; // Hiking path
    }
    if (catLower.includes('river') || catLower.includes('water')) {
      return 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=600&q=80';
    }
    if (catLower.includes('road') || catLower.includes('highway') || catLower.includes('street')) {
      return 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=600&q=80';
    }
    if (catLower.includes('heritage') || catLower.includes('temple') || catLower.includes('religious') || catLower.includes('cultural')) {
      return 'https://images.unsplash.com/photo-1602631985686-2bb0f303797e?auto=format&fit=crop&w=600&q=80';
    }
  }

  // 3. General Fallback (Phewa Lake image is visually striking)
  return customImageUrl || 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=600&q=80';
};
