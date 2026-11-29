/*
let currentItem = null;
let startX = 0;
let startY = 0;
let initialLeft = 0;
let initialTop = 0;

// 1. Mousedown: Nur auf die Items, die man bewegen darf
document.querySelectorAll('.draggable .item').forEach(item => {
  item.addEventListener('mousedown', (e) => {
    e.preventDefault(); 
    
    currentItem = item;
    
    startX = e.clientX;
    startY = e.clientY;
    
    initialLeft = item.offsetLeft;
    initialTop = item.offsetTop;
    
    item.style.cursor = 'grabbing'; 
  });
});

// 2. Mousemove: Auf dem ganzen Dokument
document.addEventListener('mousemove', (e) => {
  if (!currentItem) return; 

  const dx = e.clientX - startX;
  const dy = e.clientY - startY;

  currentItem.style.left = `${initialLeft + dx}px`;
  currentItem.style.top = `${initialTop + dy}px`;
});

// 3. Mouseup: Wenn man loslässt
document.addEventListener('mouseup', () => {
  if (currentItem) {
    currentItem.style.cursor = 'inherit';

    const className = currentItem.classList[1] || 'item';
    console.log(`.${className} { width: ${currentItem.offsetWidth}px; top: ${currentItem.style.top}; left: ${currentItem.style.left}; z-index: ${getComputedStyle(currentItem).zIndex}; }`);

    currentItem = null;
  }
});
\*