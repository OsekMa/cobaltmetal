(() => {
  const section = document.querySelector('#cobalt-mines');
  if (!section) return;

  // Representative positions for country totals, in degrees [longitude, latitude].
  const locations = {
    COD: [24, -4], IDN: [120, -2], RUS: [86, 62], MDG: [47, -20],
    AUS: [134, -25], PHL: [121, 16], CAN: [-105, 58], PNG: [145, -6],
    CHN: [104, 34], CUB: [-79, 22], TUR: [35, 39], USA: [-98, 39],
  };

  const scriptUrl = document.currentScript.src;
  const locale = document.documentElement.lang;
  const unit = locale.startsWith('zh') ? '吨' : 't';
  const percent = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 1,
    signDisplay: 'exceptZero',
  });
  const radians = Math.PI / 180;
  const tau = 2 * Math.PI;
  const home = { lon: 48 * radians, lat: 12 * radians };
  const explorer = section.querySelector('.cobalt-mines-explorer');
  const selector = section.querySelector('#cobalt-country');
  const stage = section.querySelector('.cobalt-mines-stage');
  const canvas = stage.querySelector('canvas');
  const context = canvas.getContext('2d');
  const markerLayer = stage.querySelector('.cobalt-mines-markers');
  const heading = explorer.querySelector('h3');
  const note = explorer.querySelector('.cobalt-mines-note');
  const supplierLink = explorer.querySelector('.cobalt-mines-supplier-link');
  const supplierDirectory = supplierLink.getAttribute('href').split('#')[0];
  const detail = Object.fromEntries(Array.from(
    explorer.querySelectorAll('[data-detail]'),
    element => [element.dataset.detail, element],
  ));
  const modes = Array.from(explorer.querySelectorAll('[data-column]'));

  const countries = Array.from(section.querySelectorAll('tr[data-country]'), row => {
    const id = row.dataset.country;
    const [lon, lat] = locations[id].map(value => value * radians);
    const values = Array.from(row.cells, cell => cell.textContent);
    const [name] = values;
    const marker = document.createElement('button');
    marker.type = 'button';
    marker.className = 'cobalt-mines-marker';
    marker.hidden = true;
    const label = document.createElement('span');
    label.setAttribute('aria-hidden', 'true');
    label.textContent = name;
    marker.append(label);
    markerLayer.append(marker);
    marker.addEventListener('click', () => selectCountry(id));
    return {
      id, name, lon, lat, values, marker, note: row.dataset.note,
      amounts: values.slice(1).map(value => Number(value.replaceAll(',', ''))),
    };
  });

  for (const country of [...countries].sort((a, b) => a.name.localeCompare(b.name, locale))) {
    selector.add(new Option(country.name, country.id));
  }

  let lon = home.lon;
  let lat = home.lat;
  let column = 2;
  let frame = null;
  let drag = null;
  let texture = null;
  const size = 450;
  const radius = 197;
  const center = size / 2;
  let sphere = null;

  function requestDraw() {
    if (sphere && frame === null) frame = requestAnimationFrame(draw);
  }

  function selectCountry(id, centerOnCountry = false) {
    const country = countries.find(candidate => candidate.id === id);
    selector.value = id;
    heading.textContent = country.name;
    detail[2].textContent = country.values[2] + ' ' + unit;
    detail[3].textContent = country.values[3] + ' ' + unit;
    const [previous, current] = country.amounts;
    detail.trend.textContent = percent.format((current - previous) / previous);
    note.textContent = country.note;
    note.hidden = !country.note;
    supplierLink.href = supplierDirectory + '#cobalt-suppliers-' + country.id.toLowerCase();
    for (const candidate of countries) {
      candidate.marker.setAttribute('aria-pressed', String(candidate === country));
    }
    if (centerOnCountry) rotateTo(country.lon, country.lat);
  }

  function setMetric(nextColumn) {
    column = nextColumn;
    for (const mode of modes) {
      mode.setAttribute('aria-pressed', String(Number(mode.dataset.column) === column));
    }

    const max = Math.max(...countries.map(country => country.amounts[column - 1]));
    for (const { name, values, amounts, marker } of countries) {
      const diameter = 8 + 24 * Math.sqrt(amounts[column - 1] / max);
      marker.style.setProperty('--marker-size', diameter + 'px');
      marker.setAttribute('aria-label', name + ', ' + values[column] + ' ' + unit);
    }
  }

  function rotateTo(nextLon, nextLat) {
    lon = Math.atan2(Math.sin(nextLon), Math.cos(nextLon));
    lat = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, nextLat));
    requestDraw();
  }

  function draw() {
    frame = null;
    const sinLat = Math.sin(lat);
    const cosLat = Math.cos(lat);
    const { bitmap, pixels, vectors } = sphere;

    // Inverse orthographic projection samples the satellite texture on the visible hemisphere.
    for (let i = 0, v = 0; i < pixels.length; i++, v += 4) {
      const x = vectors[v];
      const y = vectors[v + 1];
      const z = vectors[v + 2];
      const light = vectors[v + 3];
      const rim = Math.pow(1 - z, 5);
      let red = 12;
      let green = 34;
      let blue = 67;
      if (texture) {
        const sampleLon = Math.atan2(x, z * cosLat - y * sinLat) + lon;
        const sampleLat = Math.asin(Math.max(-1, Math.min(1, y * cosLat + z * sinLat)));
        const u = (sampleLon / tau + 1.5) % 1;
        const w = 0.5 - sampleLat / Math.PI;
        const tx = Math.floor(u * texture.width);
        const ty = Math.min(texture.height - 1, Math.floor(w * texture.height));
        const sample = (ty * texture.width + tx) * 4;
        red = texture.data[sample];
        green = texture.data[sample + 1];
        blue = texture.data[sample + 2];
      }

      const offset = pixels[i];
      bitmap.data[offset] = red * light + rim * 44;
      bitmap.data[offset + 1] = green * light + rim * 108;
      bitmap.data[offset + 2] = blue * light + rim * 172 + 8;
    }

    context.putImageData(bitmap, 0, 0);
    context.beginPath();
    context.arc(center, center, radius, 0, tau);
    context.lineWidth = 1.25;
    context.strokeStyle = '#83b9ec';
    context.stroke();

    for (const country of countries) {
      const delta = country.lon - lon;
      const north = Math.sin(country.lat);
      const east = Math.cos(country.lat);
      const forward = east * Math.cos(delta);
      country.marker.hidden = north * sinLat + forward * cosLat <= 0.035;
      if (country.marker.hidden) continue;
      country.marker.style.left = (center + radius * east * Math.sin(delta)) / size * 100 + '%';
      country.marker.style.top = (center - radius * (north * cosLat - forward * sinLat)) / size * 100 + '%';
    }
  }

  function prepareSphere() {
    canvas.width = size;
    canvas.height = size;
    const bitmap = context.createImageData(size, size);
    const pixels = [];
    const vectors = [];

    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        const x = (col + 0.5 - center) / radius;
        const y = (center - row - 0.5) / radius;
        const distance = x * x + y * y;
        if (distance > 1) continue;
        const z = Math.sqrt(1 - distance);
        const offset = (row * size + col) * 4;
        const light = 0.62 + 0.49 * z - 0.14 * x + 0.22 * y;
        bitmap.data[offset + 3] = 255;
        pixels.push(offset);
        vectors.push(x, y, z, light);
      }
    }

    return { bitmap, pixels: Uint32Array.from(pixels), vectors: Float32Array.from(vectors) };
  }

  function showMapError() {
    stage.hidden = true;
    explorer.querySelector('.cobalt-mines-map-toolbar').hidden = true;
    section.querySelector('#cobalt-mines-instructions').hidden = true;
    explorer.querySelector('.cobalt-mines-map-error').hidden = false;
  }

  selector.addEventListener('change', () => selectCountry(selector.value, true));
  selectCountry('COD');
  explorer.hidden = false;
  section.querySelector('.cobalt-mines-data').open = false;

  if (!context) {
    showMapError();
    return;
  }

  const image = new Image();
  image.addEventListener('error', showMapError, { once: true });
  image.addEventListener('load', () => {
    try {
      const source = document.createElement('canvas');
      source.width = image.naturalWidth;
      source.height = image.naturalHeight;
      const sourceContext = source.getContext('2d');
      sourceContext.drawImage(image, 0, 0);
      texture = sourceContext.getImageData(0, 0, source.width, source.height);
      requestDraw();
    } catch {
      showMapError();
    }
  }, { once: true });
  image.src = new URL('cobalt-blue-marble.webp', scriptUrl);

  for (const mode of modes) {
    mode.addEventListener('click', () => setMetric(Number(mode.dataset.column)));
  }
  explorer.querySelector('.cobalt-mines-reset').addEventListener('click', () => {
    selectCountry('COD');
    rotateTo(home.lon, home.lat);
  });

  canvas.addEventListener('keydown', event => {
    const offsets = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    const offset = offsets[event.key];
    if (!offset) return;
    event.preventDefault();
    rotateTo(lon + offset[0] * 12 * radians, lat + offset[1] * 12 * radians);
  });

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    canvas.setPointerCapture(event.pointerId);
    stage.classList.add('is-dragging');
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });

  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const scale = Math.PI / Math.max(1, canvas.clientWidth);
    rotateTo(lon - (event.clientX - drag.x) * scale, lat + (event.clientY - drag.y) * scale);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });

  canvas.addEventListener('lostpointercapture', event => {
    if (event.pointerId !== drag?.id) return;
    drag = null;
    stage.classList.remove('is-dragging');
  });

  sphere = prepareSphere();
  setMetric(column);
  requestDraw();
})();
