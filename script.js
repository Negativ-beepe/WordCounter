document.addEventListener('DOMContentLoaded', () => {
    // ЖЕСТКАЯ ПРИВЯЗКА: Находим все элементы
    const textArea = document.getElementById('text-area');
    const textDisplay = document.getElementById('text-display'); 
    const customCursor = document.getElementById('custom-cursor'); 
    const wordCountDisplay = document.getElementById('word-count'); 
    const copyButton = document.getElementById('copy-button'); 
    
    if (!textArea || !customCursor || !wordCountDisplay || !textDisplay || !copyButton) {
        console.error("Критическая ошибка: не удалось найти все необходимые элементы DOM.");
        return; 
    }

    let isSoundReady = false; 
    let typingTimer;
    
    // --- ГЛОБАЛЬНАЯ НАСТРОЙКА ЗВУКА ---
    const universalKeySound = new Audio('key_press.wav');
    const AUDIO_CONTEXT = new (window.AudioContext || window.webkitAudioContext)();
    
    // --- 0. Инициализация ---
    customCursor.style.height = '1.3em';
    
    // Храним предыдущее значение для сравнения
    let previousText = textArea.value; 

    // --- ГЛАВНАЯ ФУНКЦИЯ ДЛЯ ПЛАВНОГО ТЕКСТА ---
    function updateTextDisplay(currentText, previousText) {
        const currentLength = currentText.length;
        const previousLength = previousText.length;
        
        // --- 1. Обработка удаления (Backspace/Delete) ---
        if (currentLength < previousLength) {
            const diff = previousLength - currentLength;
            for (let i = 0; i < diff; i++) {
                if (textDisplay.lastChild) {
                    textDisplay.removeChild(textDisplay.lastChild);
                }
            }
            return;
        }

        // --- 2. Обработка вставки или новой буквы ---
        if (currentLength > previousLength) {
            const newChar = currentText.substring(previousLength, currentLength); 
            
            // Если это не единичный символ (например, вставка), сбрасываем весь текст
            if (newChar.length > 1) {
                textDisplay.innerHTML = currentText.split('').map(char => 
                    `<span style="opacity: 1; transition: opacity 0.4s ease-out;">${char === '\n' ? '<br>' : char}</span>`
                ).join('');
                return;
            }
            
            // --- Добавление новой буквы с плавностью (0.4с) ---
            const charContent = newChar === '\n' ? '<br>' : newChar; 
            
            const newSpan = document.createElement('span');
            newSpan.style.opacity = '0';
            // Увеличиваем время transition для замедления (0.4с)
            newSpan.style.transition = 'opacity 0.4s ease-out'; 
            
            if (newChar === '\n') {
                newSpan.innerHTML = '<br>';
            } else {
                newSpan.textContent = newChar;
            }
            
            textDisplay.appendChild(newSpan);
            
            // requestAnimationFrame нужен, чтобы браузер успел отрисовать opacity: 0
            requestAnimationFrame(() => {
                newSpan.style.opacity = '1';
            });
        }
    }
    
    // --- 1. Загрузка, Сохранение и Прокрутка ---
    const savedText = localStorage.getItem('myWordCounterText');
    if (savedText) {
        textArea.value = savedText;
        textDisplay.innerHTML = savedText.split('').map(char => 
            `<span style="opacity: 1;">${char === '\n' ? '<br>' : char}</span>`
        ).join('');
        previousText = savedText;
        scrollTextToBottom();
    } else {
        textDisplay.innerHTML = '';
        previousText = '';
    }
    updateCounts(); 

    // КЛЮЧЕВОЙ ОБРАБОТЧИК: Вызывает все обновления
    textArea.addEventListener('input', () => {
        const currentText = textArea.value;
        localStorage.setItem('myWordCounterText', currentText);
        
        updateTextDisplay(currentText, previousText);
        previousText = currentText; 
        
        updateCounts(); 
        updateCursorPosition();
        syncScroll();
    });
    
    // --- ФУНКЦИОНАЛ КОПИРОВАНИЯ ---
    copyButton.addEventListener('click', async () => {
        const textToCopy = textArea.value;
        // Сохраняем оригинальный текст подсказки
        const originalTooltip = copyButton.dataset.tooltip;
        
        try {
            await navigator.clipboard.writeText(textToCopy);
            copyButton.dataset.tooltip = 'Скопировано!';
            // Визуальный фидбек: акцентный цвет
            copyButton.style.borderColor = 'var(--accent-color)';
            copyButton.style.color = 'var(--accent-color)';
            copyButton.style.background = 'rgba(208, 0, 0, 0.1)';
            
        } catch (err) {
            copyButton.dataset.tooltip = 'Ошибка';
        }
        
        // Возвращаем кнопку в исходное состояние через 2 секунды
        setTimeout(() => {
            copyButton.dataset.tooltip = originalTooltip;
            copyButton.style.borderColor = 'rgba(255, 255, 255, 0.1)';
            copyButton.style.color = 'rgba(255, 255, 255, 0.4)';
            copyButton.style.background = 'transparent';
        }, 2000);
    });

    
    function scrollTextToBottom() {
        textArea.scrollTop = textArea.scrollHeight;
        syncScroll();
    }
    
    function syncScroll() {
        textDisplay.scrollTop = textArea.scrollTop;
    }
    textArea.addEventListener('scroll', syncScroll); 
    
    function updateCounts() {
        const text = textArea.value;
        const words = text.trim().split(/\s+/).filter(word => word.length > 0);
        const wordCount = words.length;
        wordCountDisplay.textContent = wordCount; 
    }
    
    // --- 2. Звук печати и Курсор ---
    document.addEventListener('click', activateSound, { once: true });
    document.addEventListener('keydown', activateSound, { once: true });

    function activateSound() {
        isSoundReady = true;
        if (AUDIO_CONTEXT.state === 'suspended') {
            AUDIO_CONTEXT.resume().catch(e => console.error("Не удалось возобновить AudioContext:", e));
        }
        
        textArea.removeEventListener('keydown', handleKeyPress);
        textArea.addEventListener('keydown', handleKeyPress);
    }

    function handleKeyPress(e) {
        if (!isSoundReady) return; 
        
        customCursor.classList.add('is-typing');
        
        clearTimeout(typingTimer);
        typingTimer = setTimeout(() => {
            customCursor.classList.remove('is-typing');
        }, 300); 

        const key = e.key;
        if (key.length > 1 && key !== ' ') {
            return; 
        }
        universalKeySound.currentTime = 0; 
        universalKeySound.play().catch(error => {
             console.error("Ошибка воспроизведения key_press.wav:", error);
        });
    }
    
    // --- 3. Плавная Каретка ---
    
    function updateCursorPosition() {
        if (document.activeElement !== textArea) {
            customCursor.style.opacity = '0'; 
            return;
        }

        const cursorData = getCursorXY(textArea, textArea.selectionStart);
        
        if (cursorData) {
            customCursor.style.transform = `translate(${cursorData.x}px, ${cursorData.y}px)`;
            customCursor.style.opacity = '1';
        } else {
            customCursor.style.opacity = '0';
        }
    }

    textArea.addEventListener('input', updateCursorPosition);
    textArea.addEventListener('focus', updateCursorPosition);
    textArea.addEventListener('blur', () => {
        customCursor.style.opacity = '0';
        clearTimeout(typingTimer);
        customCursor.classList.remove('is-typing'); 
    });
    textArea.addEventListener('keyup', updateCursorPosition);
    textArea.addEventListener('mouseup', updateCursorPosition);

    function getCursorXY(input, selectionPoint) {
        const { offsetLeft: inputX, offsetTop: inputY } = input;
        
        const div = document.createElement('div');
        const copyStyle = getComputedStyle(input);
        
        const styleProps = [
            'font-size', 'font-family', 'font-weight', 'line-height',
            'width', 'height', 'padding-top', 'padding-right', 
            'padding-bottom', 'padding-left', 'text-align', 
            'box-sizing', 'white-space', 'word-break'
        ];
        
        for (const prop of styleProps) {
            div.style[prop] = copyStyle[prop];
        }
        
        div.style.position = 'absolute';
        div.style.left = inputX + 'px';
        div.style.top = inputY + 'px';
        div.style.overflow = 'auto'; 
        div.style.visibility = 'hidden'; 
        
        const span = document.createElement('span');
        span.textContent = input.value.substring(0, selectionPoint);
        div.appendChild(span);

        const span2 = document.createElement('span');
        span2.textContent = '|'; 
        span2.style.visibility = 'hidden';
        div.appendChild(span2);

        document.body.appendChild(div);

        div.scrollTop = input.scrollTop;
        div.scrollLeft = input.scrollLeft;

        const { offsetLeft: span2X, offsetTop: span2Y } = span2;
        document.body.removeChild(div);
        
        // Коррекции, которые ты выставил
        const correctionY = -13; 
        const correctionX = 179; 

        return {
            x: inputX + span2X - input.scrollLeft - correctionX, 
            y: inputY + span2Y - input.scrollTop - correctionY
        };
    }
    
    updateCursorPosition();
});

