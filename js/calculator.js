(() => {
	'use strict';

	/* ------------------------------------------------------------------------
	   1. ESTADO DE LA APLICACIÓN
	   ------------------------------------------------------------------------ */
	const state = {
		tokens: [],            // Ejemplo: ['125', '+', '45', '×', '2']
		currentInput: '0',     // Número actual que se está escribiendo
		justEvaluated: false,  // Indica si se acaba de presionar '='
		lastError: false,      // Indica si la última operación resultó en error (ej. div por 0)
		history: []            // Lista de { id, expression, result, rawResult }
	};

	const STORAGE_KEYS = {
		THEME: 'md3_calc_theme',
		HISTORY: 'md3_calc_history'
	};

	const OPERATORS = ['+', '-', '×', '÷'];

	/* ------------------------------------------------------------------------
	   2. REFERENCIAS AL DOM
	   ------------------------------------------------------------------------ */
	const elExpression = document.getElementById('expression-display');
	const elResult = document.getElementById('result-display');
	const elStatus = document.getElementById('status-indicator');
	const elHistoryList = document.getElementById('history-list');
	const elHistoryEmpty = document.getElementById('history-empty');
	const elHistoryBadge = document.getElementById('history-badge');
	const elThemeBtn = document.getElementById('theme-toggle-btn');
	const elThemeLabel = document.getElementById('theme-label');
	const elIconSun = document.getElementById('icon-sun');
	const elIconMoon = document.getElementById('icon-moon');
	const elToast = document.getElementById('toast-msg');

	// Elementos del drawer móvil
	const elHistoryPanel = document.getElementById('history-panel');
	const elHistoryBackdrop = document.getElementById('history-backdrop');
	const elMobileHistoryBtn = document.getElementById('mobile-history-btn');
	const elCloseHistoryBtn = document.getElementById('close-history-btn');

	/* ------------------------------------------------------------------------
	   3. GESTIÓN DE TEMA CLARO / OSCURO (CON PERSISTENCIA)
	   ------------------------------------------------------------------------ */
	function applyTheme(isDark) {
		const html = document.documentElement;
		if (isDark) {
			html.classList.add('dark');
			elThemeBtn.setAttribute('aria-checked', 'true');
			elThemeLabel.textContent = 'Modo claro';
			elIconSun.classList.remove('hidden');
			elIconMoon.classList.add('hidden');
		} else {
			html.classList.remove('dark');
			elThemeBtn.setAttribute('aria-checked', 'false');
			elThemeLabel.textContent = 'Modo oscuro';
			elIconSun.classList.add('hidden');
			elIconMoon.classList.remove('hidden');
		}
		try {
			localStorage.setItem(STORAGE_KEYS.THEME, isDark ? 'dark' : 'light');
		} catch (e) { /* Ignorar si localStorage está restringido */ }
	}

	function initTheme() {
		let savedTheme = null;
		try {
			savedTheme = localStorage.getItem(STORAGE_KEYS.THEME);
		} catch (e) { }

		if (savedTheme) {
			applyTheme(savedTheme === 'dark');
		} else {
			const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
			applyTheme(prefersDark);
		}
	}

	elThemeBtn.addEventListener('click', () => {
		const isCurrentlyDark = document.documentElement.classList.contains('dark');
		applyTheme(!isCurrentlyDark);
	});

	/* ------------------------------------------------------------------------
	   4. EVALUADOR MATEMÁTICO SEGURO (SIN EVAL - PRECEDENCIA DE OPERADORES)
	   ------------------------------------------------------------------------ */
	/**
	 * Evalúa un arreglo de tokens ['12', '+', '4', '×', '3'] respetando
	 * la jerarquía estándar: primero × y ÷ (izq a der), luego + y - (izq a der).
	 */
	function evaluateTokens(rawTokens) {
		if (!rawTokens || rawTokens.length === 0) return 0;

		// Clonar tokens y limpiar si termina en operador colgante
		const tokens = [...rawTokens];
		if (OPERATORS.includes(tokens[tokens.length - 1])) {
			tokens.pop();
		}
		if (tokens.length === 0) return 0;

		// Convertir strings numéricos a Number
		const parsed = tokens.map((tok, idx) => {
			if (idx % 2 === 0) {
				const num = parseFloat(tok);
				if (Number.isNaN(num)) throw new Error('Número inválido');
				return num;
			}
			return tok;
		});

		// Paso 1: Multiplicación y División
		const pass1 = [parsed[0]];
		for (let i = 1; i < parsed.length; i += 2) {
			const op = parsed[i];
			const nextVal = parsed[i + 1];

			if (op === '×' || op === '÷') {
				const prevVal = pass1.pop();
				if (op === '÷') {
					if (nextVal === 0) {
						throw new Error('División por cero');
					}
					pass1.push(prevVal / nextVal);
				} else {
					pass1.push(prevVal * nextVal);
				}
			} else {
				pass1.push(op, nextVal);
			}
		}

		// Paso 2: Suma y Resta
		let total = pass1[0];
		for (let i = 1; i < pass1.length; i += 2) {
			const op = pass1[i];
			const nextVal = pass1[i + 1];
			if (op === '+') {
				total += nextVal;
			} else if (op === '-') {
				total -= nextVal;
			}
		}

		if (!Number.isFinite(total)) {
			throw new Error('Resultado fuera de rango');
		}

		// Evitar errores clásicos de coma flotante (ej. 0.1 + 0.2 = 0.30000000000000004)
		return Math.round((total + Number.EPSILON) * 1e12) / 1e12;
	}

	/**
	 * Formatea un número para mostrarlo de forma limpia con separadores de miles
	 * sin afectar los decimales que el usuario aún está escribiendo.
	 */
	function formatNumberDisplay(numStr) {
		if (numStr === 'Error' || numStr === 'No se puede dividir entre 0') return numStr;
		if (numStr === '' || numStr === '-') return numStr || '0';

		const isNegative = numStr.startsWith('-');
		const cleanStr = isNegative ? numStr.slice(1) : numStr;
		const parts = cleanStr.split('.');
		const intPart = parts[0];
		const decPart = parts[1];

		// Formatear parte entera con comas de miles
		const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
		const sign = isNegative ? '-' : '';

		if (parts.length > 1) {
			return `${sign}${formattedInt}.${decPart}`;
		}
		return `${sign}${formattedInt}`;
	}

	function formatResultDisplay(numStr) {
		if (numStr === 'Error' || numStr === 'No se puede dividir entre 0') return numStr;

		const num = Number(numStr);
		if (!Number.isFinite(num)) return numStr;

		const roundedStr = num.toFixed(4)
			.replace(/\.?0+$/, '');
		return formatNumberDisplay(roundedStr);
	}

	/* ------------------------------------------------------------------------
	   5. OPERACIONES DE LA CALCULADORA (DÍGITOS, OPERADORES, BORRAR, IGUAL)
	   ------------------------------------------------------------------------ */
	function inputDigit(digit) {
		if (state.lastError) {
			clearAll();
		}

		if (state.justEvaluated) {
			state.tokens = [];
			state.currentInput = digit;
			state.justEvaluated = false;
		} else if (state.currentInput === '0') {
			state.currentInput = digit;
		} else if (state.currentInput === '-0') {
			state.currentInput = '-' + digit;
		} else {
			// Limitar longitud razonable por número (16 dígitos)
			const digitsOnly = state.currentInput.replace(/[^0-9]/g, '');
			if (digitsOnly.length >= 16) return;
			state.currentInput += digit;
		}

		updateDisplay();
	}

	function inputDecimal() {
		if (state.lastError) {
			clearAll();
		}

		if (state.justEvaluated) {
			state.tokens = [];
			state.currentInput = '0.';
			state.justEvaluated = false;
			updateDisplay();
			return;
		}

		// Si el usuario presionó operador y luego directamente '.', iniciar '0.'
		if (state.currentInput === '') {
			state.currentInput = '0.';
			updateDisplay();
			return;
		}

		// Validación: evitar múltiples puntos decimales en el mismo número
		if (!state.currentInput.includes('.')) {
			state.currentInput += '.';
			updateDisplay();
		}
	}

	function inputOperator(op) {
		if (state.lastError) {
			clearAll();
		}

		if (state.justEvaluated) {
			// Continuar operando sobre el resultado obtenido
			state.tokens = [state.currentInput, op];
			state.currentInput = '';
			state.justEvaluated = false;
			updateDisplay();
			return;
		}

		// Si currentInput está vacío, significa que el último token ya es un operador -> reemplazarlo
		if (state.currentInput === '' && state.tokens.length > 0) {
			state.tokens[state.tokens.length - 1] = op;
		} else {
			// Normalizar número si termina en punto (ej. "5." -> "5")
			const normalized = state.currentInput.endsWith('.')
				? state.currentInput.slice(0, -1)
				: (state.currentInput || '0');

			state.tokens.push(normalized, op);
			state.currentInput = '';
		}

		updateDisplay();
	}

	function deleteLast() {
		if (state.lastError) {
			clearAll();
			return;
		}

		if (state.justEvaluated) {
			// Si ya se evaluó, permitir editar el resultado como un número normal
			state.justEvaluated = false;
			state.tokens = [];
		}

		if (state.currentInput.length > 0) {
			state.currentInput = state.currentInput.slice(0, -1);
			if (state.currentInput === '-' || state.currentInput === '') {
				state.currentInput = state.tokens.length === 0 ? '0' : '';
			}
		} else if (state.tokens.length > 0) {
			// Eliminar el operador pendiente y recuperar el número anterior para seguir editándolo
			state.tokens.pop(); // Quita operador
			const prevNum = state.tokens.pop(); // Recupera número previo
			state.currentInput = prevNum || '0';
		}

		updateDisplay();
	}

	function clearAll() {
		state.tokens = [];
		state.currentInput = '0';
		state.justEvaluated = false;
		state.lastError = false;
		updateDisplay();
	}

	function calculateEquals() {
		if (state.lastError) {
			clearAll();
			return;
		}

		// Construir expresión completa para evaluar
		const evalTokens = [...state.tokens];
		if (state.currentInput !== '') {
			const normalized = state.currentInput.endsWith('.')
				? state.currentInput.slice(0, -1)
				: state.currentInput;
			evalTokens.push(normalized);
		} else if (evalTokens.length > 0 && OPERATORS.includes(evalTokens[evalTokens.length - 1])) {
			evalTokens.pop();
		}

		if (evalTokens.length === 0) return;

		// Cadena legible de la expresión completa (ej. "125 + 45 × 2")
		const expressionStr = evalTokens
			.map((t, i) => (i % 2 === 0 ? formatNumberDisplay(t) : t))
			.join(' ');

		try {
			const numericResult = evaluateTokens(evalTokens);
			const rawResultStr = String(numericResult);
			const formattedResult = formatResultDisplay(rawResultStr);

			// Guardar en historial solo si hubo al menos una operación (3+ tokens)
			if (evalTokens.length >= 3) {
				addToHistory(expressionStr, formattedResult, rawResultStr);
			}

			// Actualizar estado mostrando la frase completa arriba y el resultado final abajo
			elExpression.textContent = expressionStr;
			elResult.textContent = formattedResult;
			elStatus.textContent = 'Resultado final';

			state.tokens = [];
			state.currentInput = rawResultStr;
			state.justEvaluated = true;
			state.lastError = false;

			scrollDisplaysToEnd();
		} catch (err) {
			elExpression.textContent = expressionStr;
			elResult.textContent = err.message === 'División por cero'
				? 'No se puede dividir entre 0'
				: 'Error';
			elStatus.textContent = 'Error matemático';
			state.lastError = true;
			state.justEvaluated = false;
		}
	}

	/* ------------------------------------------------------------------------
	   6. ACTUALIZACIÓN DE LA PANTALLA DUAL EN TIEMPO REAL
	   ------------------------------------------------------------------------ */
	function updateDisplay() {
		if (state.lastError) return;

		// Construir la frase completa que se está digitando
		const displayParts = state.tokens.map((t, idx) =>
			idx % 2 === 0 ? formatNumberDisplay(t) : t
		);

		if (state.currentInput !== '') {
			displayParts.push(formatNumberDisplay(state.currentInput));
		}

		const fullExpressionText = displayParts.join(' ') || '0';
		elExpression.textContent = fullExpressionText;

		// Calcular vista previa en tiempo real si ya hay al menos una operación completa
		const previewTokens = [...state.tokens];
		if (state.currentInput !== '' && state.currentInput !== '-') {
			previewTokens.push(state.currentInput);
		}

		if (previewTokens.length >= 3 && !OPERATORS.includes(previewTokens[previewTokens.length - 1])) {
			try {
				const liveVal = evaluateTokens(previewTokens);
				elResult.textContent = formatResultDisplay(String(liveVal));
				elStatus.textContent = 'Vista previa';
			} catch (e) {
				elResult.textContent = e.message === 'División por cero' ? '÷ 0 indefinido' : '...';
				elStatus.textContent = 'Advertencia';
			}
		} else {
			// Mostrar el número actual que se está escribiendo o el último ingresado
			const activeNum = state.currentInput !== ''
				? state.currentInput
				: (state.tokens.length >= 2 ? state.tokens[state.tokens.length - 2] : '0');
			elResult.textContent = formatResultDisplay(activeNum);
			elStatus.textContent = 'Expresión';
		}

		scrollDisplaysToEnd();
	}

	function scrollDisplaysToEnd() {
		elExpression.scrollLeft = elExpression.scrollWidth;
		elResult.scrollLeft = elResult.scrollWidth;
	}

	/* ------------------------------------------------------------------------
	   7. GESTIÓN DEL HISTORIAL DE CÁLCULOS
	   ------------------------------------------------------------------------ */
	function loadHistory() {
		try {
			const saved = localStorage.getItem(STORAGE_KEYS.HISTORY);
			if (saved) {
				state.history = JSON.parse(saved);
			}
		} catch (e) {
			state.history = [];
		}
		renderHistory();
	}

	function saveHistory() {
		try {
			localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(state.history));
		} catch (e) { }
	}

	function addToHistory(expression, formattedResult, rawResult) {
		const entry = {
			id: Date.now(),
			expression,
			result: formattedResult,
			rawResult
		};
		state.history.unshift(entry);
		// Mantener un máximo de 50 cálculos recientes
		if (state.history.length > 50) {
			state.history.pop();
		}
		saveHistory();
		renderHistory();
	}

	function renderHistory() {
		elHistoryBadge.textContent = state.history.length;

		// Limpiar nodos previos excepto el mensaje vacío
		Array.from(elHistoryList.children).forEach(child => {
			if (child.id !== 'history-empty') {
				child.remove();
			}
		});

		if (state.history.length === 0) {
			elHistoryEmpty.classList.remove('hidden');
			return;
		}

		elHistoryEmpty.classList.add('hidden');

		state.history.forEach(item => {
			const card = document.createElement('button');
			card.type = 'button';
			card.className = 'history-item w-full text-right p-3.5 rounded-2xl flex flex-col gap-1 cursor-pointer';
			card.title = 'Haz clic para usar este resultado';

			card.innerHTML = `
            <span class="font-mono-calc text-xs sm:text-sm opacity-75 break-all">${escapeHTML(item.expression)} =</span>
            <span class="font-mono-calc text-lg sm:text-xl font-semibold" style="color: var(--md-sys-color-primary);">${escapeHTML(item.result)}</span>
          `;

			card.addEventListener('click', () => {
				reuseHistoryResult(item);
				closeMobileHistory();
			});

			elHistoryList.appendChild(card);
		});
	}

	function reuseHistoryResult(item) {
		if (state.lastError) {
			clearAll();
		}

		// Si el usuario estaba escribiendo tras un operador (ej. "50 + "), inserta el resultado ahí
		if (state.tokens.length > 0 && state.currentInput === '') {
			state.currentInput = item.rawResult;
			state.justEvaluated = false;
		} else {
			state.tokens = [];
			state.currentInput = item.rawResult;
			state.justEvaluated = false;
		}

		updateDisplay();
		showToast(`Resultado cargado: ${item.result}`);
	}

	document.getElementById('clear-history-btn').addEventListener('click', () => {
		if (state.history.length === 0) return;
		state.history = [];
		saveHistory();
		renderHistory();
		showToast('Historial borrado');
	});

	/* ------------------------------------------------------------------------
	   8. DRAWER DE HISTORIAL EN DISPOSITIVOS MÓVILES
	   ------------------------------------------------------------------------ */
	function openMobileHistory() {
		elHistoryBackdrop.classList.remove('hidden');
		requestAnimationFrame(() => {
			elHistoryBackdrop.classList.remove('opacity-0');
			elHistoryPanel.classList.remove('translate-y-full');
		});
	}

	function closeMobileHistory() {
		elHistoryBackdrop.classList.add('opacity-0');
		elHistoryPanel.classList.add('translate-y-full');
		setTimeout(() => {
			elHistoryBackdrop.classList.add('hidden');
		}, 300);
	}

	elMobileHistoryBtn.addEventListener('click', openMobileHistory);
	elCloseHistoryBtn.addEventListener('click', closeMobileHistory);
	elHistoryBackdrop.addEventListener('click', closeMobileHistory);

	/* ------------------------------------------------------------------------
	   9. EFECTO RIPPLE MATERIAL DESIGN Y EVENTOS DE BOTONES
	   ------------------------------------------------------------------------ */
	function createRipple(button, clientX, clientY) {
		const rect = button.getBoundingClientRect();
		const diameter = Math.max(rect.width, rect.height);
		const radius = diameter / 2;

		const circle = document.createElement('span');
		circle.classList.add('md-ripple');
		circle.style.width = circle.style.height = `${diameter}px`;

		const x = clientX !== undefined ? clientX - rect.left - radius : rect.width / 2 - radius;
		const y = clientY !== undefined ? clientY - rect.top - radius : rect.height / 2 - radius;

		circle.style.left = `${x}px`;
		circle.style.top = `${y}px`;

		const existing = button.querySelector('.md-ripple');
		if (existing) existing.remove();

		button.appendChild(circle);
		circle.addEventListener('animationend', () => circle.remove());
	}

	// Asignar listeners a todos los botones con clase .md-btn
	document.querySelectorAll('.md-btn').forEach(btn => {
		btn.addEventListener('pointerdown', (e) => {
			createRipple(btn, e.clientX, e.clientY);
		});

		btn.addEventListener('click', () => {
			const digit = btn.dataset.digit;
			const operator = btn.dataset.operator;
			const decimal = btn.dataset.decimal;
			const action = btn.dataset.action;

			if (digit !== undefined) {
				inputDigit(digit);
			} else if (operator !== undefined) {
				inputOperator(operator);
			} else if (decimal !== undefined) {
				inputDecimal();
			} else if (action === 'clear-all') {
				clearAll();
			} else if (action === 'delete') {
				deleteLast();
			} else if (action === 'equals') {
				calculateEquals();
			}
		});
	});

	/* ------------------------------------------------------------------------
	   10. SOPORTE PARA TECLADO FÍSICO
	   ------------------------------------------------------------------------ */
	document.addEventListener('keydown', (e) => {
		// Ignorar si se usan combinaciones de control (Ctrl+C, etc.)
		if (e.ctrlKey || e.metaKey || e.altKey) return;

		let key = e.key;
		if (key === ',') key = '.';
		if (key === '=') key = 'Enter';

		let targetSelector = null;

		if (/^[0-9]$/.test(key)) {
			e.preventDefault();
			inputDigit(key);
			targetSelector = `[data-key="${key}"]`;
		} else if (key === '.') {
			e.preventDefault();
			inputDecimal();
			targetSelector = `[data-key="."]`;
		} else if (key === '+') {
			e.preventDefault();
			inputOperator('+');
			targetSelector = `[data-key="+"]`;
		} else if (key === '-') {
			e.preventDefault();
			inputOperator('-');
			targetSelector = `[data-key="-"]`;
		} else if (key === '*') {
			e.preventDefault();
			inputOperator('×');
			targetSelector = `[data-key="*"]`;
		} else if (key === '/') {
			e.preventDefault();
			inputOperator('÷');
			targetSelector = `[data-key="/"]`;
		} else if (key === 'Enter') {
			e.preventDefault();
			calculateEquals();
			targetSelector = `[data-key="Enter"]`;
		} else if (key === 'Backspace') {
			e.preventDefault();
			deleteLast();
			targetSelector = `[data-key="Backspace"]`;
		} else if (key === 'Escape' || key.toLowerCase() === 'c') {
			e.preventDefault();
			clearAll();
			targetSelector = `[data-key="Escape"]`;
		}

		// Feedback visual en el botón correspondiente
		if (targetSelector) {
			const btn = document.querySelector(targetSelector);
			if (btn) {
				btn.classList.add('is-pressed');
				createRipple(btn);
				setTimeout(() => btn.classList.remove('is-pressed'), 140);
			}
		}
	});

	/* ------------------------------------------------------------------------
	   11. UTILIDADES AUXILIARES (COPIAR AL PORTAPAPELES Y TOAST)
	   ------------------------------------------------------------------------ */
	let toastTimer = null;
	function showToast(message) {
		elToast.textContent = message;
		elToast.classList.remove('opacity-0', 'translate-y-3');
		clearTimeout(toastTimer);
		toastTimer = setTimeout(() => {
			elToast.classList.add('opacity-0', 'translate-y-3');
		}, 2000);
	}

	document.getElementById('copy-result-btn').addEventListener('click', () => {
		const textToCopy = elResult.textContent.replace(/,/g, '');
		const tempInput = document.createElement('textarea');
		tempInput.value = textToCopy;
		document.body.appendChild(tempInput);
		tempInput.select();
		try {
			document.execCommand('copy');
			showToast(`Copiado: ${elResult.textContent}`);
		} catch (err) {
			showToast('No se pudo copiar');
		}
		document.body.removeChild(tempInput);
	});

	function escapeHTML(str) {
		return String(str)
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;');
	}

	/* ------------------------------------------------------------------------
	   12. INICIALIZACIÓN
	   ------------------------------------------------------------------------ */
	initTheme();
	loadHistory();
	updateDisplay();
})();


function displayBorders(){
	var elements = document.all;
	for (var i = 0; i < elements.length; i++) {
		/* random color */
		const r = Math.floor(Math.random() * 256);
		const g = Math.floor(Math.random() * 256);
		const b = Math.floor(Math.random() * 256);
		elements[i].style.border = `1px solid rgb(${r}, ${g}, ${b})`;
	}
}