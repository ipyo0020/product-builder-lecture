const formats = {
  square: 1080,
  feed: 1350,
  story: 1920
};

const fields = [
  ['title', 72],
  ['type', 28],
  ['summary', 240]
];

const copy = {
  ko: {
    heading: '공유 이미지 만들기', close: '닫기', size: '이미지 크기', preview: '공유 이미지 미리보기',
    square: '정사각형 · 1080×1080', feed: '피드 · 1080×1350', story: '스토리 · 1080×1920',
    title: '해몽 제목', type: '꿈의 유형', summary: '핵심 해몽 요약', include: '이미지에 표시',
    privacy: '빈 제목과 요약에는 공용 문구가 표시됩니다. 숨길 항목은 체크를 해제하고, 저장 전에 개인 정보가 없는지 확인하세요.',
    insert: '해몽 제목·유형·요약 불러오기', erase: '작성 내용 비우기',
    save: 'PNG 저장', share: '이미지 공유', instagram: '공유 메뉴에서 Instagram을 선택하세요. 목록에 없으면 이미지를 저장한 뒤 Instagram의 게시물 또는 스토리에 추가하세요.',
    fallback: '이미지 공유를 지원하지 않는 환경에서는 PNG를 저장해 사용하세요.',
    error: '공유 이미지를 준비하지 못했어요. 다시 열어주세요.',
    shareError: '공유 메뉴를 열지 못했어요. PNG로 저장할 수 있어요.',
    label: '오늘의 꿈 해몽', brand: '몽몽이', defaultTitle: '당신의 꿈에는 어떤 이야기가 숨어 있을까요?',
    defaultSummary: '몽몽이에서 지난밤 꿈의 의미를 살펴보세요.'
  },
  en: {
    heading: 'Create a share image', close: 'Close', size: 'Image size', preview: 'Share image preview',
    square: 'Square · 1080×1080', feed: 'Feed · 1080×1350', story: 'Story · 1080×1920',
    title: 'Reading title', type: 'Dream type', summary: 'Reading summary', include: 'Show on image',
    privacy: 'Blank titles and summaries use public wording. Uncheck an item to hide it, and review the preview for personal details before saving.',
    insert: 'Use reading title, type and summary', erase: 'Clear custom text',
    save: 'Save PNG', share: 'Share image', instagram: 'Choose Instagram from the share sheet. If it isn’t listed, save the image and add it to an Instagram post or story.',
    fallback: 'If image sharing is unavailable, you can save the PNG.',
    error: 'The share image couldn’t be created. Open the preview again to retry.',
    shareError: 'The share sheet couldn’t be opened. You can save the PNG instead.',
    label: 'TODAY’S DREAM READING', brand: 'MONGMONG AI', defaultTitle: 'What stories are hidden in your dreams?',
    defaultSummary: 'Discover what last night’s dream might mean with Mongmong.'
  }
};

const serif = '"Cormorant Garamond", "Noto Serif KR", "AppleMyungjo", Georgia, serif';
const sans = '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';

function wrap(ctx, text, width) {
  const lines = [];
  for (const paragraph of text.split(/\n/)) {
    let line = '';
    for (const word of paragraph.trim().match(/\s+|[^\s]+/gu) || []) {
      const next = line + word;
      if (ctx.measureText(next).width <= width) {
        line = next;
        continue;
      }
      if (line && ctx.measureText(word.trimStart()).width <= width) {
        lines.push(line.trimEnd());
        line = word.trimStart();
        continue;
      }
      for (const character of word) {
        if (line && ctx.measureText(line + character).width > width) {
          lines.push(line.trimEnd());
          line = character.trimStart();
        } else {
          line += character;
        }
      }
    }
    lines.push(line.trim());
  }
  return lines;
}

function linesFor(ctx, text, width, size, minSize, lineLimit, weight, font) {
  for (let px = size; px >= minSize; px -= 2) {
    ctx.font = `${weight} ${px}px ${font}`;
    const lines = wrap(ctx, text, width);
    if (lines.length <= lineLimit) return {lines, step: Math.round(px * 1.28), font: ctx.font};
  }
  const lines = wrap(ctx, text, width).slice(0, lineLimit);
  let last = lines.at(-1).trimEnd();
  while (last && ctx.measureText(last + '…').width > width) last = Array.from(last).slice(0, -1).join('');
  lines[lines.length - 1] = last + '…';
  return {lines, step: Math.round(minSize * 1.28), font: ctx.font};
}

function drawLines(ctx, group, x, y, color) {
  ctx.font = group.font;
  ctx.fillStyle = color;
  group.lines.forEach((line, index) => ctx.fillText(line, x, y + index * group.step));
}

function glow(ctx, x, y, radius, color) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'transparent');
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function sparkle(ctx, x, y, size, color) {
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.quadraticCurveTo(x + 2, y - 2, x + size, y);
  ctx.quadraticCurveTo(x + 2, y + 2, x, y + size);
  ctx.quadraticCurveTo(x - 2, y + 2, x - size, y);
  ctx.quadraticCurveTo(x - 2, y - 2, x, y - size);
  ctx.fillStyle = color;
  ctx.fill();
}

function drawCard(canvas, height, wording, locale, mascot) {
  const width = 1080;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable');
  const center = width / 2;
  const extended = height - 1080;
  const artY = 348 + extended * 0.39;
  const artSize = 280 + extended * 0.26;
  const headingY = 558 + extended * 0.57;

  const base = ctx.createLinearGradient(0, 0, width, height);
  base.addColorStop(0, '#0c1027');
  base.addColorStop(0.56, '#1b1736');
  base.addColorStop(1, '#0b1025');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, width, height);
  glow(ctx, center, artY, 400 + extended * 0.18, 'rgba(151, 104, 213, .44)');
  glow(ctx, center, artY - artSize * 0.24, artSize * 0.64, 'rgba(247, 200, 137, .24)');

  for (let index = 1; index <= 115; index++) {
    const x = 56 + (index * 173.922) % 968;
    const y = 52 + (index * 121.417) % (height - 104);
    if (Math.abs(x - center) < 390 && y >= headingY - 22) continue;
    const size = 0.8 + (index % 5) * 0.29;
    ctx.fillStyle = index % 3 ? '#e8dbff63' : '#ffe2a1a8';
    ctx.fillRect(x, y, size, size);
  }
  sparkle(ctx, 322 - extended * 0.06, artY - artSize * 0.30, 18, '#fbe2b1');
  sparkle(ctx, 762 + extended * 0.06, artY - artSize * 0.03, 22, '#efe1ff');
  sparkle(ctx, 293 - extended * 0.06, artY + artSize * 0.25, 8, '#d0adf9');

  const gold = '#c8a773';
  ctx.strokeStyle = gold;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(33, 33, width - 66, height - 66);
  ctx.strokeStyle = '#c8a77355';
  ctx.lineWidth = 1;
  ctx.strokeRect(43, 43, width - 86, height - 86);
  ctx.strokeStyle = '#f9da9d99';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(center, artY, artSize * 0.54, 0, Math.PI * 2);
  ctx.stroke();

  const ratio = Math.min(artSize / mascot.naturalWidth, artSize / mascot.naturalHeight);
  const mascotWidth = mascot.naturalWidth * ratio;
  const mascotHeight = mascot.naturalHeight * ratio;
  ctx.drawImage(mascot, center - mascotWidth / 2, artY - mascotHeight / 2, mascotWidth, mascotHeight);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#f7dfb3';
  ctx.font = `700 34px ${sans}`;
  ctx.fillText(locale.brand, center, 82 + extended * 0.045);
  if (locale.brand !== 'MONGMONG AI') {
    ctx.font = `600 16px ${sans}`;
    ctx.fillStyle = '#e0c7a9';
    ctx.fillText('MONGMONG AI', center, 130 + extended * 0.045);
  }

  ctx.fillStyle = '#f6d798';
  ctx.font = `650 25px ${sans}`;
  ctx.fillText(locale.label, center, headingY - 52);
  let y = headingY;
  if (wording.title) {
    const title = linesFor(ctx, wording.title, 840, 56, 36, 2, 700, serif);
    drawLines(ctx, title, center, y, '#fff3da');
    y += title.step * title.lines.length + 10;
  }
  if (wording.type) {
    const type = linesFor(ctx, wording.type, 760, 29, 23, 1, 650, sans);
    drawLines(ctx, type, center, y, '#d7baf5');
    y += type.step + 10;
  }
  if (wording.summary) {
    const summary = linesFor(ctx, wording.summary, 820, 29, 19, 5, 400, sans);
    drawLines(ctx, summary, center, y + 2, '#eee3fc');
  }
  const footerY = height - 104 - extended * 0.05;
  ctx.fillStyle = '#c8a77388';
  ctx.fillRect(center - 112, footerY - 16, 224, 1);
  ctx.font = `550 24px ${sans}`;
  ctx.fillStyle = '#f6d798';
  ctx.fillText('mongmongai.com', center, footerY);
}

const mascotAsset = new URL('../mongmongi-mascot.webp', import.meta.url);
let mascotImage;
function loadMascot() {
  mascotImage ||= new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Mascot image is unavailable'));
    image.src = mascotAsset.href;
  }).catch(error => {
    mascotImage = undefined;
    throw error;
  });
  return mascotImage;
}

function pngFile(canvas, aspect) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(new File([blob], `mongmong-${aspect}.png`, {type:'image/png'}));
      else reject(new Error('PNG encoding failed'));
    }, 'image/png');
  });
}

function download(file) {
  const url = URL.createObjectURL(file);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = file.name;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function canShareImage(file) {
  try {
    return typeof navigator.share === 'function' && navigator.canShare?.({files:[file]}) === true;
  } catch {
    return false;
  }
}

export function openShareCard({language, result, instagram=false, onSave=()=>{}, onShare=()=>{}}) {
  const current = document.querySelector('.share-card-dialog');
  if (current?.open) return;
  const locale = copy[language] || copy.en;
  const dialog = document.createElement('dialog');
  dialog.className = 'share-card-dialog';
  dialog.setAttribute('aria-labelledby', 'share-card-title');
  dialog.setAttribute('data-clarity-mask', 'true');
  dialog.innerHTML = `
    <header class="share-card-header">
      <h2 id="share-card-title">${locale.heading}</h2>
      <form method="dialog"><button class="share-card-close" aria-label="${locale.close}" autofocus>×</button></form>
    </header>
    <div class="share-card-grid">
      <div class="share-card-preview"><canvas role="img" aria-label="${locale.preview}"></canvas></div>
      <div class="share-card-options">
        <p>${locale.privacy}</p>
        <label>${locale.size}<select data-card-size>
          ${Object.keys(formats).map(format=>`<option value="${format}">${locale[format]}</option>`).join('')}
        </select></label>
        <div class="share-card-fields">
          ${fields.map(([key, limit])=>`<fieldset class="share-card-field">
            <legend>${locale[key]}</legend>
            ${key === 'summary' ? `<textarea data-card-field="${key}" aria-label="${locale[key]}" rows="3" maxlength="${limit}"></textarea>` :
              `<input data-card-field="${key}" aria-label="${locale[key]}" type="text" maxlength="${limit}">`}
            <label class="share-card-visibility"><input type="checkbox" data-card-include="${key}" checked>${locale.include}</label>
          </fieldset>`).join('')}
        </div>
        <div class="share-card-edits">
          ${result ? `<button type="button" data-card-insert>${locale.insert}</button>` : ''}
          <button type="button" data-card-erase>${locale.erase}</button>
        </div>
        <p class="share-card-help">${instagram ? locale.instagram : locale.fallback}</p>
        <div class="share-card-actions">
          <button type="button" class="share-card-save" disabled>${locale.save}</button>
          <button type="button" class="share-card-share" hidden disabled>${locale.share}</button>
        </div>
        <p class="share-card-status" role="status" aria-live="polite"></p>
      </div>
    </div>`;
  document.body.append(dialog);
  dialog.addEventListener('close', () => dialog.remove(), {once:true});

  const canvas = dialog.querySelector('canvas');
  const aspect = dialog.querySelector('[data-card-size]');
  const inputs = [...dialog.querySelectorAll('[data-card-field]')];
  const visibility = [...dialog.querySelectorAll('[data-card-include]')];
  const save = dialog.querySelector('.share-card-save');
  const share = dialog.querySelector('.share-card-share');
  const status = dialog.querySelector('.share-card-status');
  dialog.showModal();

  let file;
  let previewId = 0;
  let timer;
  function refresh() {
    const id = ++previewId;
    file = undefined;
    save.disabled = true;
    share.disabled = true;
    status.textContent = '';
    const format = aspect.value;
    const wording = Object.fromEntries(inputs.map(input=>[input.dataset.cardField, input.value.trim()]));
    wording.title ||= locale.defaultTitle;
    wording.summary ||= locale.defaultSummary;
    for (const checkbox of visibility) {
      if (!checkbox.checked) wording[checkbox.dataset.cardInclude] = '';
    }
    clearTimeout(timer);
    timer = setTimeout(async () => {
      try {
        const mascot = await loadMascot();
        if (id !== previewId || !dialog.open) return;
        drawCard(canvas, formats[format], wording, locale, mascot);
        const image = await pngFile(canvas, format);
        if (id !== previewId || !dialog.open) return;
        file = image;
        share.hidden = !canShareImage(image);
        share.disabled = share.hidden;
        save.disabled = false;
      } catch {
        if (id === previewId && dialog.open) status.textContent = locale.error;
      }
    }, 70);
  }

  aspect.addEventListener('change', refresh);
  inputs.forEach(input=>input.addEventListener('input', refresh));
  visibility.forEach(checkbox=>checkbox.addEventListener('change', refresh));
  dialog.querySelector('[data-card-insert]')?.addEventListener('click', () => {
    for (const input of inputs) {
      const value = result[input.dataset.cardField];
      input.value = typeof value === 'string' ? value.slice(0, input.maxLength) : '';
    }
    refresh();
  });
  dialog.querySelector('[data-card-erase]').addEventListener('click', () => {
    inputs.forEach(input=>{input.value = '';});
    refresh();
  });
  save.addEventListener('click', () => {
    if (!file) return;
    download(file);
    onSave(aspect.value);
  });
  share.addEventListener('click', async () => {
    if (!file || !canShareImage(file)) return;
    try {
      const pending = navigator.share({files:[file]});
      onShare(aspect.value);
      await pending;
    } catch (error) {
      if (error?.name !== 'AbortError') status.textContent = locale.shareError;
    }
  });
  refresh();
}
